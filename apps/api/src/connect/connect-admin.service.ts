import { randomBytes } from "node:crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CardStatus, LeadStatus, TrackingSource } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  CreateCardDto,
  CreateStaffProfileDto,
  ListLeadsQueryDto,
  UpdateCardStatusDto,
  UpdateLeadStatusDto,
  UpdateStaffProfileDto,
} from "./connect-admin.dto.js";

@Injectable()
export class ConnectAdminService {
  private readonly publicBaseUrl = (process.env.CONNECT_PUBLIC_BASE_URL ?? "http://localhost:5173").replace(/\/$/, "");

  constructor(private readonly prisma: PrismaService) {}

  async listStaff() {
    const staff = await this.prisma.staffProfile.findMany({
      orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
      include: {
        cards: {
          orderBy: { createdAt: "desc" },
          include: { trackingLinks: { orderBy: { source: "asc" } } },
        },
      },
    });

    return staff.map((profile) => ({
      ...profile,
      cards: profile.cards.map((card) => ({
        ...card,
        trackingLinks: card.trackingLinks.map((link) => ({
          id: link.id,
          source: link.source,
          isActive: link.isActive,
          url: this.linkUrl(link.token),
        })),
      })),
    }));
  }

  async listLeads(query: ListLeadsQueryDto) {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: "insensitive" as const } },
              { email: { contains: query.search, mode: "insensitive" as const } },
              { phone: { contains: query.search } },
              { message: { contains: query.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: query.limit,
        include: this.leadAdminInclude(),
      }),
      this.prisma.lead.count({ where }),
    ]);

    return { data, total, page: query.page, limit: query.limit, pageCount: Math.ceil(total / query.limit) };
  }

  async getLead(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id }, include: this.leadAdminInclude() });
    if (!lead) throw new NotFoundException("Lead not found.");
    return lead;
  }

  async updateLeadStatus(id: string, dto: UpdateLeadStatusDto) {
    const existing = await this.prisma.lead.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("Lead not found.");
    return this.prisma.lead.update({ where: { id }, data: { status: dto.status as LeadStatus }, include: this.leadAdminInclude() });
  }

  async createStaff(dto: CreateStaffProfileDto) {
    const baseSlug = dto.fullName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "staff";
    const slug = `${baseSlug}-${randomBytes(3).toString("hex")}`;

    return this.prisma.staffProfile.create({
      data: {
        slug,
        fullName: dto.fullName,
        jobTitle: dto.jobTitle,
        bio: dto.bio || null,
        photoUrl: dto.photoUrl || null,
        email: dto.email || null,
        phone: dto.phone || null,
        whatsapp: dto.whatsapp || null,
      },
    });
  }

  async updateStaff(id: string, dto: UpdateStaffProfileDto) {
    const existing = await this.prisma.staffProfile.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("Staff profile not found.");

    return this.prisma.staffProfile.update({
      where: { id },
      data: {
        ...(dto.fullName !== undefined && { fullName: dto.fullName }),
        ...(dto.jobTitle !== undefined && { jobTitle: dto.jobTitle }),
        ...(dto.bio !== undefined && { bio: dto.bio || null }),
        ...(dto.photoUrl !== undefined && { photoUrl: dto.photoUrl || null }),
        ...(dto.email !== undefined && { email: dto.email || null }),
        ...(dto.phone !== undefined && { phone: dto.phone || null }),
        ...(dto.whatsapp !== undefined && { whatsapp: dto.whatsapp || null }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async createCard(staffProfileId: string, dto: CreateCardDto) {
    return this.prisma.$transaction(async (transaction) => {
      const staff = await transaction.staffProfile.findUnique({
        where: { id: staffProfileId },
        select: { id: true, isActive: true },
      });
      if (!staff) throw new NotFoundException("Staff profile not found.");
      if (!staff.isActive) throw new BadRequestException("Activate the staff profile before issuing a card.");

      const card = await transaction.smartCard.create({
        data: { staffProfileId, serialNumber: dto.serialNumber || null },
      });
      const nfcToken = randomBytes(24).toString("base64url");
      const qrToken = randomBytes(24).toString("base64url");
      const [nfc, qr] = await Promise.all([
        transaction.trackingLink.create({
          data: { token: nfcToken, source: TrackingSource.NFC, staffProfileId, cardId: card.id },
        }),
        transaction.trackingLink.create({
          data: { token: qrToken, source: TrackingSource.QR, staffProfileId, cardId: card.id },
        }),
      ]);

      return {
        ...card,
        trackingLinks: [nfc, qr].map((link) => ({
          id: link.id,
          source: link.source,
          url: this.linkUrl(link.token),
        })),
      };
    });
  }

  async updateCardStatus(id: string, dto: UpdateCardStatusDto) {
    const existing = await this.prisma.smartCard.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("Card not found.");

    return this.prisma.smartCard.update({
      where: { id },
      data: {
        status: dto.status as CardStatus,
        disabledAt: dto.status === CardStatus.ACTIVE ? null : new Date(),
      },
    });
  }

  private linkUrl(token: string): string {
    return `${this.publicBaseUrl}/c/${token}`;
  }

  private leadAdminInclude() {
    return {
      staffProfile: { select: { id: true, fullName: true, jobTitle: true } },
      event: { select: { id: true, name: true, startsAt: true } },
      trackingLink: {
        select: {
          id: true,
          source: true,
          card: { select: { id: true, serialNumber: true } },
        },
      },
    } as const;
  }
}
