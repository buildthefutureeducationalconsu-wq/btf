import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConnectEventStatus, InteractionType, LeadInterest } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { MailService } from "../mail/mail.service.js";
import { CreateLeadDto } from "./connect.dto.js";

const allowedPublicInteractions = new Set<InteractionType>([
  InteractionType.PROFILE_VIEW,
  InteractionType.CONTACT_DOWNLOAD,
  InteractionType.WHATSAPP_CLICK,
  InteractionType.CALL_CLICK,
  InteractionType.EMAIL_CLICK,
  InteractionType.BOOKING_CLICK,
]);

@Injectable()
export class ConnectService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async resolveLink(token: string) {
    const { link, profile } = await this.findActiveLink(token);

    await this.prisma.interactionEvent.create({
      data: {
        type: InteractionType.LINK_OPEN,
        trackingLinkId: link.id,
        staffProfileId: profile?.id,
        eventId: link.eventId,
      },
    });

    return {
      source: link.source,
      event: link.event
        ? {
            id: link.event.id,
            name: link.event.name,
            startsAt: link.event.startsAt,
            location: link.event.location,
          }
        : null,
      profile: profile
        ? {
            slug: profile.slug,
            fullName: profile.fullName,
            jobTitle: profile.jobTitle,
            bio: profile.bio,
            photoUrl: profile.photoUrl,
            email: profile.email,
            phone: profile.phone,
            whatsapp: profile.whatsapp,
          }
        : null,
    };
  }

  async trackInteraction(token: string, type: InteractionType): Promise<void> {
    if (!allowedPublicInteractions.has(type)) {
      throw new BadRequestException("This interaction cannot be submitted by a public visitor.");
    }

    const { link, profile } = await this.findActiveLink(token);
    await this.prisma.interactionEvent.create({
      data: {
        type,
        trackingLinkId: link.id,
        staffProfileId: profile?.id,
        eventId: link.eventId,
      },
    });
  }

  async createLead(token: string, dto: CreateLeadDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException("Provide either an email address or a phone number.");
    }

    const { link, profile } = await this.findActiveLink(token);

    const lead = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.lead.create({
        data: {
          fullName: dto.fullName,
          email: dto.email || null,
          phone: dto.phone || null,
          interest: dto.interest as LeadInterest,
          message: dto.message || null,
          staffProfileId: profile?.id,
          trackingLinkId: link.id,
          eventId: link.eventId,
          consentAt: new Date(),
          privacyNoticeVersion: "connect-lead-v1",
        },
        select: { id: true },
      });

      await transaction.interactionEvent.create({
        data: {
          type: InteractionType.LEAD_SUBMITTED,
          trackingLinkId: link.id,
          staffProfileId: profile?.id,
          eventId: link.eventId,
        },
      });

      return created;
    });

    const emailData = {
      id: lead.id,
      fullName: dto.fullName,
      email: dto.email || null,
      phone: dto.phone || null,
      interest: dto.interest,
      message: dto.message || null,
      staffName: profile?.fullName,
      staffEmail: profile?.email,
      eventName: link.event?.name,
      source: link.source,
    };

    void this.mailService.sendNewLeadAlert(emailData).catch(() => undefined);
    void this.mailService.sendLeadAutoReply(emailData).catch(() => undefined);

    return { id: lead.id, status: "received" as const };
  }

  private async findActiveLink(token: string) {
    const link = await this.prisma.trackingLink.findUnique({
      where: { token },
      include: {
        staffProfile: true,
        card: { include: { staffProfile: true } },
        event: true,
      },
    });

    const profile = link?.staffProfile ?? link?.card?.staffProfile ?? null;
    if (
      !link?.isActive ||
      link.event?.status === ConnectEventStatus.CANCELLED ||
      (link.card && link.card.status !== "ACTIVE") ||
      (profile && !profile.isActive)
    ) {
      throw new NotFoundException("This BTF Connect link is unavailable.");
    }

    return { link, profile };
  }
}
