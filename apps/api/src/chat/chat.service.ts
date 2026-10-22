import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateChannelDto, CreateDirectMessageDto, SendChatMessageDto } from "./chat.dto.js";
import { Prisma } from "../generated/prisma/client.js";

type ReactionEntry = {
  emoji: string;
  userIds: string[];
  userNames: string[];
};

@Injectable()
export class ChatService {
  private defaultChannelsInitialized = false;

  constructor(private readonly prisma: PrismaService) {}

  private async ensureDefaultChannels() {
    if (this.defaultChannelsInitialized) return;
    const defaults = [
      { name: "general", topic: "Team announcements, workspace discussions, and general updates" },
      { name: "morning-scrum", topic: "Daily standup updates, blockers, and scrum coordination" },
      { name: "admissions", topic: "University applications, offers, and case coordination" },
      { name: "visa-and-travel", topic: "Visa processing, embassy interviews, and travel logistics" },
    ];

    for (const def of defaults) {
      const existing = await this.prisma.chatChannel.findFirst({
        where: { name: def.name, isDirect: false },
      });
      if (!existing) {
        await this.prisma.chatChannel.create({
          data: {
            name: def.name,
            topic: def.topic,
            isDirect: false,
          },
        });
      }
    }
    this.defaultChannelsInitialized = true;
  }

  async listChannels(identity: AdminIdentity) {
    await this.ensureDefaultChannels();

    // 1. Fetch public channels
    const channels = await this.prisma.chatChannel.findMany({
      where: {
        OR: [
          { isDirect: false },
          { isDirect: true, members: { some: { userId: identity.id } } },
        ],
      },
      orderBy: [{ isDirect: "asc" }, { updatedAt: "desc" }],
      include: {
        members: {
          include: {
            user: {
              select: { id: true, displayName: true, email: true, role: true },
            },
          },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            sender: { select: { id: true, displayName: true } },
          },
        },
        _count: {
          select: { messages: true },
        },
      },
    });

    // 2. Compute unread count for current user
    const results = await Promise.all(
      channels.map(async (channel) => {
        const userMembership = channel.members.find((m) => m.userId === identity.id);
        const lastReadAt = userMembership?.lastReadAt ?? new Date(0);

        const unreadCount = await this.prisma.chatMessage.count({
          where: {
            channelId: channel.id,
            createdAt: { gt: lastReadAt },
            senderId: { not: identity.id },
          },
        });

        // For direct messages, format display name as the other participant
        let displayName = channel.name;
        let directUser: { id: string; displayName: string; email: string; role: string } | null = null;
        if (channel.isDirect) {
          const otherMember = channel.members.find((m) => m.userId !== identity.id);
          if (otherMember) {
            displayName = otherMember.user.displayName;
            directUser = otherMember.user;
          }
        }

        return {
          id: channel.id,
          name: channel.name,
          displayName,
          topic: channel.topic,
          isDirect: channel.isDirect,
          directUser,
          createdAt: channel.createdAt,
          updatedAt: channel.updatedAt,
          membersCount: channel.members.length,
          lastMessage: channel.messages[0] ?? null,
          unreadCount,
        };
      })
    );

    return results;
  }

  async createChannel(identity: AdminIdentity, dto: CreateChannelDto) {
    const cleanName = dto.name
      .toLowerCase()
      .trim()
      .replace(/^#+/, "")
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9_-]/g, "");

    if (!cleanName) {
      throw new BadRequestException("Channel name must contain valid alphanumeric characters.");
    }

    const existing = await this.prisma.chatChannel.findFirst({
      where: { name: cleanName, isDirect: false },
    });
    if (existing) {
      throw new BadRequestException(`Channel #${cleanName} already exists.`);
    }

    const channel = await this.prisma.chatChannel.create({
      data: {
        name: cleanName,
        topic: dto.topic?.trim() || null,
        isDirect: false,
        members: {
          create: {
            userId: identity.id,
          },
        },
      },
    });

    return channel;
  }

  async getOrCreateDirectMessage(identity: AdminIdentity, dto: CreateDirectMessageDto) {
    if (dto.recipientId === identity.id) {
      throw new BadRequestException("Cannot create a direct message with yourself.");
    }

    const recipient = await this.prisma.userProfile.findUnique({
      where: { id: dto.recipientId },
      select: { id: true, displayName: true, email: true, role: true },
    });
    if (!recipient) {
      throw new NotFoundException("Recipient user not found.");
    }

    // Find existing direct channel between these two users
    const existing = await this.prisma.chatChannel.findFirst({
      where: {
        isDirect: true,
        AND: [
          { members: { some: { userId: identity.id } } },
          { members: { some: { userId: dto.recipientId } } },
        ],
      },
    });

    if (existing) {
      return existing;
    }

    // Create new direct message channel
    const channel = await this.prisma.chatChannel.create({
      data: {
        name: `dm-${identity.id.slice(0, 8)}-${dto.recipientId.slice(0, 8)}`,
        isDirect: true,
        members: {
          create: [
            { userId: identity.id },
            { userId: dto.recipientId },
          ],
        },
      },
    });

    return channel;
  }

  async listMessages(identity: AdminIdentity, channelId: string, limit = 60) {
    const channel = await this.prisma.chatChannel.findUnique({
      where: { id: channelId },
      include: {
        members: { select: { userId: true } },
      },
    });

    if (!channel) {
      throw new NotFoundException("Chat channel not found.");
    }

    // For direct messages, verify membership
    if (channel.isDirect && !channel.members.some((m) => m.userId === identity.id)) {
      throw new ForbiddenException("You are not a participant in this conversation.");
    }

    // Auto-join public channel if not yet joined
    if (!channel.isDirect && !channel.members.some((m) => m.userId === identity.id)) {
      await this.prisma.chatMember.upsert({
        where: { channelId_userId: { channelId, userId: identity.id } },
        create: { channelId, userId: identity.id },
        update: {},
      });
    }

    // Mark channel read
    await this.markChannelRead(identity, channelId);

    const messages = await this.prisma.chatMessage.findMany({
      where: { channelId },
      orderBy: { createdAt: "asc" },
      take: limit,
      include: {
        sender: {
          select: { id: true, displayName: true, email: true, role: true },
        },
        linkedTask: {
          select: { id: true, title: true, status: true, priority: true, project: { select: { name: true } } },
        },
        linkedCase: {
          select: { id: true, fullName: true, stage: true, serviceType: true },
        },
      },
    });

    return {
      channel: {
        id: channel.id,
        name: channel.name,
        topic: channel.topic,
        isDirect: channel.isDirect,
      },
      messages,
    };
  }

  async sendMessage(identity: AdminIdentity, channelId: string, dto: SendChatMessageDto) {
    const channel = await this.prisma.chatChannel.findUnique({
      where: { id: channelId },
      include: { members: { select: { userId: true } } },
    });

    if (!channel) {
      throw new NotFoundException("Channel not found.");
    }

    if (channel.isDirect && !channel.members.some((m) => m.userId === identity.id)) {
      throw new ForbiddenException("You cannot send messages to this conversation.");
    }

    // Auto-join if public
    await this.prisma.chatMember.upsert({
      where: { channelId_userId: { channelId, userId: identity.id } },
      create: { channelId, userId: identity.id, lastReadAt: new Date() },
      update: { lastReadAt: new Date() },
    });

    const message = await this.prisma.chatMessage.create({
      data: {
        channelId,
        senderId: identity.id,
        content: dto.content.trim(),
        linkedTaskId: dto.linkedTaskId || null,
        linkedCaseId: dto.linkedCaseId || null,
      },
      include: {
        sender: {
          select: { id: true, displayName: true, email: true, role: true },
        },
        linkedTask: {
          select: { id: true, title: true, status: true, priority: true, project: { select: { name: true } } },
        },
        linkedCase: {
          select: { id: true, fullName: true, stage: true, serviceType: true },
        },
      },
    });

    // Touch channel updatedAt
    await this.prisma.chatChannel.update({
      where: { id: channelId },
      data: { updatedAt: new Date() },
    });

    return message;
  }

  async markChannelRead(identity: AdminIdentity, channelId: string) {
    await this.prisma.chatMember.upsert({
      where: { channelId_userId: { channelId, userId: identity.id } },
      create: { channelId, userId: identity.id, lastReadAt: new Date() },
      update: { lastReadAt: new Date() },
    });
    return { ok: true };
  }

  async toggleReaction(identity: AdminIdentity, messageId: string, emoji: string) {
    const message = await this.prisma.chatMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new NotFoundException("Message not found.");
    }

    const currentReactions: ReactionEntry[] = Array.isArray(message.reactions)
      ? (message.reactions as unknown as ReactionEntry[])
      : [];

    let reaction = currentReactions.find((r) => r.emoji === emoji);

    if (reaction) {
      const userIndex = reaction.userIds.indexOf(identity.id);
      if (userIndex >= 0) {
        // Remove reaction
        reaction.userIds.splice(userIndex, 1);
        reaction.userNames.splice(userIndex, 1);
      } else {
        // Add reaction
        reaction.userIds.push(identity.id);
        reaction.userNames.push(identity.email);
      }
    } else {
      currentReactions.push({
        emoji,
        userIds: [identity.id],
        userNames: [identity.email],
      });
    }

    // Filter out reactions with 0 users
    const filtered = currentReactions.filter((r) => r.userIds.length > 0);

    const updated = await this.prisma.chatMessage.update({
      where: { id: messageId },
      data: { reactions: filtered as unknown as Prisma.InputJsonValue },
      include: {
        sender: { select: { id: true, displayName: true, email: true, role: true } },
      },
    });

    return updated;
  }

  async togglePin(identity: AdminIdentity, messageId: string) {
    const message = await this.prisma.chatMessage.findUnique({
      where: { id: messageId },
    });

    if (!message) {
      throw new NotFoundException("Message not found.");
    }

    return this.prisma.chatMessage.update({
      where: { id: messageId },
      data: { pinned: !message.pinned },
    });
  }

  async listWorkspaceUsers(identity: AdminIdentity) {
    return this.prisma.userProfile.findMany({
      where: { isActive: true },
      select: {
        id: true,
        displayName: true,
        email: true,
        role: true,
      },
      orderBy: { displayName: "asc" },
    });
  }
}
