import { randomBytes } from "node:crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CardStatus, ConnectEventStatus, InteractionType, LeadStatus, Prisma, TrackingSource } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { GoogleCalendarService } from "./google-calendar.service.js";
import {
  CreateCardDto,
  CreateConnectEventDto,
  CreateStaffProfileDto,
  ListLeadsQueryDto,
  UpdateCardStatusDto,
  UpdateConnectEventDto,
  UpdateLeadStatusDto,
  UpdateStaffProfileDto,
} from "./connect-admin.dto.js";

const eventAdminInclude = {
  staff: {
    orderBy: { assignedAt: "asc" },
    include: { staffProfile: { select: { id: true, fullName: true, jobTitle: true, isActive: true } } },
  },
  trackingLinks: {
    where: { source: TrackingSource.QR, cardId: null },
    orderBy: { createdAt: "asc" },
    include: { staffProfile: { select: { id: true, fullName: true, jobTitle: true, isActive: true } } },
  },
  _count: { select: { interactions: true, leads: true } },
} as const;
type EventAdminRecord = Prisma.ConnectEventGetPayload<{ include: typeof eventAdminInclude }>;

@Injectable()
export class ConnectAdminService {
  private readonly publicBaseUrl = (process.env.CONNECT_PUBLIC_BASE_URL ?? "http://localhost:5173").replace(/\/$/, "");

  constructor(private readonly prisma: PrismaService, private readonly googleCalendar: GoogleCalendarService) {}

  async listEvents() {
    const events = await this.prisma.connectEvent.findMany({
      orderBy: [{ startsAt: "desc" }, { name: "asc" }],
      include: eventAdminInclude,
    });
    return events.map((event) => this.serializeEvent(event));
  }

  async getAnalytics() {
    const [grouped, totalInteractions, recentActivity, totalLeads, nfcTaps, qrScans] = await Promise.all([
      this.prisma.interactionEvent.groupBy({ by: ["type"], _count: { _all: true } }),
      this.prisma.interactionEvent.count(),
      this.prisma.interactionEvent.findMany({
        orderBy: { occurredAt: "desc" },
        take: 12,
        include: {
          staffProfile: { select: { id: true, fullName: true, jobTitle: true } },
          event: { select: { id: true, name: true } },
          trackingLink: { select: { source: true, card: { select: { serialNumber: true } } } },
        },
      }),
      this.prisma.lead.count(),
      this.prisma.interactionEvent.count({ where: { type: InteractionType.LINK_OPEN, trackingLink: { is: { source: TrackingSource.NFC } } } }),
      this.prisma.interactionEvent.count({ where: { type: InteractionType.LINK_OPEN, trackingLink: { is: { source: TrackingSource.QR } } } }),
    ]);

    const byType = Object.fromEntries(grouped.map((item) => [item.type, item._count._all]));
    return {
      totalInteractions,
      totalLeads,
      scansAndTaps: byType[InteractionType.LINK_OPEN] ?? 0,
      nfcTaps,
      qrScans,
      profileViews: byType[InteractionType.PROFILE_VIEW] ?? 0,
      byType,
      recentActivity,
    };
  }

  async getEvent(id: string) {
    const event = await this.prisma.connectEvent.findUnique({ where: { id }, include: eventAdminInclude });
    if (!event) throw new NotFoundException("Event not found.");
    return this.serializeEvent(event);
  }

  async createEvent(dto: CreateConnectEventDto) {
    const staffProfileIds = [...new Set(dto.staffProfileIds ?? [])];
    const startsAt = new Date(dto.startsAt);
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    this.validateEventDates(startsAt, endsAt);
    await this.assertActiveStaff(staffProfileIds);

    const event = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.connectEvent.create({
        data: {
          name: dto.name,
          description: dto.description || null,
          location: dto.location || null,
          startsAt,
          endsAt,
        },
      });
      if (staffProfileIds.length) {
        await transaction.connectEventStaff.createMany({ data: staffProfileIds.map((staffProfileId) => ({ eventId: created.id, staffProfileId })) });
        await Promise.all(staffProfileIds.map((staffProfileId) => this.createEventTrackingLink(transaction, created.id, staffProfileId)));
      }
      return created;
    });

    await this.googleCalendar.syncEvent(event.id);

    return this.getEvent(event.id);
  }

  async updateEvent(id: string, dto: UpdateConnectEventDto) {
    const existing = await this.prisma.connectEvent.findUnique({
      where: { id },
      select: { id: true, startsAt: true, endsAt: true, staff: { select: { staffProfileId: true } } },
    });
    if (!existing) throw new NotFoundException("Event not found.");

    const startsAt = dto.startsAt === undefined ? existing.startsAt : new Date(dto.startsAt);
    const endsAt = dto.endsAt === undefined ? existing.endsAt : dto.endsAt ? new Date(dto.endsAt) : null;
    this.validateEventDates(startsAt, endsAt);

    const currentStaffIds = new Set(existing.staff.map((assignment) => assignment.staffProfileId));
    const nextStaffIds = dto.staffProfileIds === undefined ? currentStaffIds : new Set(dto.staffProfileIds);
    const addedStaffIds = [...nextStaffIds].filter((staffId) => !currentStaffIds.has(staffId));
    const removedStaffIds = [...currentStaffIds].filter((staffId) => !nextStaffIds.has(staffId));
    await this.assertActiveStaff(addedStaffIds);

    await this.prisma.$transaction(async (transaction) => {
      await transaction.connectEvent.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.description !== undefined && { description: dto.description || null }),
          ...(dto.location !== undefined && { location: dto.location || null }),
          ...(dto.startsAt !== undefined && { startsAt }),
          ...(dto.endsAt !== undefined && { endsAt }),
          ...(dto.status !== undefined && { status: dto.status as ConnectEventStatus }),
        },
      });
      if (removedStaffIds.length) {
        await transaction.connectEventStaff.deleteMany({ where: { eventId: id, staffProfileId: { in: removedStaffIds } } });
        await transaction.trackingLink.updateMany({ where: { eventId: id, staffProfileId: { in: removedStaffIds }, cardId: null }, data: { isActive: false } });
      }
      if (addedStaffIds.length) {
        await transaction.connectEventStaff.createMany({ data: addedStaffIds.map((staffProfileId) => ({ eventId: id, staffProfileId })) });
        await Promise.all(addedStaffIds.map((staffProfileId) => this.createEventTrackingLink(transaction, id, staffProfileId)));
      }
    });

    await this.googleCalendar.syncEvent(id);

    return this.getEvent(id);
  }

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

    return this.prisma.$transaction(async (transaction) => {
      const profile = await transaction.staffProfile.create({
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

      const card = await transaction.smartCard.create({ data: { staffProfileId: profile.id } });
      const [nfc, qr] = await Promise.all([
        transaction.trackingLink.create({
          data: { token: randomBytes(24).toString("base64url"), source: TrackingSource.NFC, staffProfileId: profile.id, cardId: card.id },
        }),
        transaction.trackingLink.create({
          data: { token: randomBytes(24).toString("base64url"), source: TrackingSource.QR, staffProfileId: profile.id, cardId: card.id },
        }),
      ]);

      return {
        ...profile,
        cards: [{
          ...card,
          trackingLinks: [nfc, qr].map((link) => ({
            id: link.id,
            source: link.source,
            isActive: link.isActive,
            url: this.linkUrl(link.token),
          })),
        }],
      };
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

  private serializeEvent(event: EventAdminRecord) {
    const { staff, trackingLinks, ...details } = event;
    return {
      ...details,
      staff: staff.map((assignment) => assignment.staffProfile),
      campaignLinks: trackingLinks.map((link) => ({
        id: link.id,
        isActive: link.isActive,
        url: this.linkUrl(link.token),
        staffProfile: link.staffProfile,
      })),
    };
  }

  private validateEventDates(startsAt: Date, endsAt: Date | null): void {
    if (!Number.isFinite(startsAt.getTime()) || (endsAt && !Number.isFinite(endsAt.getTime()))) {
      throw new BadRequestException("Event dates must be valid.");
    }
    if (endsAt && endsAt <= startsAt) {
      throw new BadRequestException("Event end time must be after its start time.");
    }
  }

  private async assertActiveStaff(staffProfileIds: string[]): Promise<void> {
    if (!staffProfileIds.length) return;
    const activeStaff = await this.prisma.staffProfile.findMany({
      where: { id: { in: staffProfileIds }, isActive: true },
      select: { id: true },
    });
    if (activeStaff.length !== staffProfileIds.length) {
      throw new BadRequestException("Select only active staff profiles for an event.");
    }
  }

  private async createEventTrackingLink(transaction: Prisma.TransactionClient, eventId: string, staffProfileId: string) {
    return transaction.trackingLink.create({
      data: {
        token: randomBytes(24).toString("base64url"),
        source: TrackingSource.QR,
        staffProfileId,
        eventId,
      },
    });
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
