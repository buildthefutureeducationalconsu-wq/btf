import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { CrmServiceType, OrganizationType, ResearchStatus, type Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateResearchEntryDto, ResearchImportItemDto, UpdateResearchEntryDto } from "./research.dto.js";

const include = {
  organization: { select: { id: true, name: true, countryCode: true, website: true } },
  owner: { select: { id: true, displayName: true, email: true } },
  createdBy: { select: { id: true, displayName: true } },
  fundingOptions: { orderBy: { type: "asc" as const } },
} as const;

@Injectable()
export class ResearchService {
  constructor(private readonly prisma: PrismaService) {}

  private validateTuition(dto: CreateResearchEntryDto) {
    const hasRangeStart = dto.tuitionMinAmount != null;
    const hasRangeEnd = dto.tuitionMaxAmount != null;
    if (hasRangeStart !== hasRangeEnd) throw new BadRequestException("Enter both the minimum and maximum tuition values.");
    if (hasRangeStart && dto.tuitionMinAmount! > dto.tuitionMaxAmount!) throw new BadRequestException("Tuition minimum cannot exceed tuition maximum.");
    if (hasRangeStart && dto.tuitionAmount != null) throw new BadRequestException("Enter a single tuition amount or a tuition range, not both.");
  }

  async list(filters: { query?: string; service?: string; country?: string; status?: string; page?: number; pageSize?: number }) {
    const service = Object.values(CrmServiceType).includes(filters.service as CrmServiceType) ? filters.service as CrmServiceType : undefined;
    const status = Object.values(ResearchStatus).includes(filters.status as ResearchStatus) ? filters.status as ResearchStatus : undefined;
    const country = filters.country?.trim().toUpperCase();
    const q = filters.query?.trim();
    const where: Prisma.ResearchEntryWhereInput = {
        ...(service ? { serviceType: service } : {}),
        ...(status ? { status } : {}),
        ...(country ? { countryCode: country } : {}),
        ...(q ? { OR: [
          { title: { contains: q, mode: "insensitive" } },
          { institutionName: { contains: q, mode: "insensitive" } },
          { subjectArea: { contains: q, mode: "insensitive" } },
          { organization: { name: { contains: q, mode: "insensitive" } } },
        ] } : {}),
    };
    const pageSize = Math.min(100, Math.max(1, Math.floor(filters.pageSize || 25)));
    const total = await this.prisma.researchEntry.count({ where });
    const totalPages = Math.ceil(total / pageSize);
    const page = Math.min(Math.max(1, Math.floor(filters.page || 1)), Math.max(1, totalPages));
    const [items, allTotal, verified, needsAttention] = await Promise.all([
      this.prisma.researchEntry.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include,
      }),
      this.prisma.researchEntry.count(),
      this.prisma.researchEntry.count({ where: { status: ResearchStatus.VERIFIED } }),
      this.prisma.researchEntry.count({ where: { status: { in: [ResearchStatus.NEEDS_UPDATE, ResearchStatus.TO_VERIFY] } } }),
    ]);
    return { items, total, page, pageSize, totalPages, stats: { total: allTotal, verified, needsAttention } };
  }

  async options() {
    const members = await this.prisma.userProfile.findMany({ where: { isActive: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } });
    const countries = await this.prisma.researchEntry.findMany({ where: { countryCode: { not: null } }, distinct: ["countryCode"], select: { countryCode: true }, orderBy: { countryCode: "asc" } });
    return { members, countries: countries.map((item) => item.countryCode).filter((code): code is string => Boolean(code)) };
  }

  async create(identity: AdminIdentity, dto: CreateResearchEntryDto) {
    this.validateTuition(dto);
    const ownerId = dto.ownerId || identity.id;
    await this.ensureActiveMember(ownerId);
    const organizationId = await this.resolveInstitution(dto.institutionName, dto.countryCode, dto.sourceUrl, dto.serviceType);
    const countryCode = (dto.countryCode || "").toUpperCase() || null;
    const verifiedAt = dto.verifiedAt ? new Date(dto.verifiedAt) : (dto.status === ResearchStatus.VERIFIED ? new Date() : null);
    return this.prisma.researchEntry.create({
      data: {
        serviceType: dto.serviceType, title: dto.title, institutionName: dto.institutionName || null,
        organizationId, countryCode, subjectArea: dto.subjectArea || null, degreeLevel: dto.degreeLevel || null,
        intake: dto.intake || null, programDuration: dto.programDuration || null, studyOptions: dto.studyOptions || null, programDelivery: dto.programDelivery || null,
        tuitionAmount: dto.tuitionAmount ?? null, tuitionMinAmount: dto.tuitionMinAmount ?? null, tuitionMaxAmount: dto.tuitionMaxAmount ?? null,
        tuitionCurrency: dto.tuitionCurrency?.toUpperCase() || null, tuitionBasis: dto.tuitionBasis || null, tuitionNotes: dto.tuitionNotes || null,
        applicationFeeAmount: dto.applicationFeeAmount ?? null, applicationFeeCurrency: dto.applicationFeeCurrency?.toUpperCase() || null, applicationFeeNotes: dto.applicationFeeNotes || null,
        applicationDeadlines: dto.applicationDeadlines || null, otherFees: dto.otherFees || null,
        admissionRequirements: dto.admissionRequirements || null, scholarshipAvailable: dto.scholarshipAvailable || null, fundingNotes: dto.fundingNotes || null, notes: dto.notes || null,
        sourceUrl: dto.sourceUrl || null, status: dto.status ?? ResearchStatus.TO_VERIFY, verifiedAt,
        ownerId, createdById: identity.id,
        fundingOptions: dto.fundingOptions?.length ? { create: dto.fundingOptions.map((option) => ({
          name: option.name, type: option.type, amount: option.amount ?? null, currency: option.currency?.toUpperCase() || null,
          eligibility: option.eligibility || null, deadline: option.deadline ? new Date(`${option.deadline.slice(0, 10)}T00:00:00.000Z`) : null,
          sourceUrl: option.sourceUrl || null,
        })) } : undefined,
      }, include,
    });
  }

  async import(identity: AdminIdentity, entries: ResearchImportItemDto[]) {
    const result: Array<{ row: number; status: "IMPORTED" | "SKIPPED" | "ERROR"; message?: string }> = [];
    for (let index = 0; index < entries.length; index += 1) {
      const { entry, sourceRow } = entries[index];
      try {
        const existing = await this.prisma.researchEntry.findFirst({ where: {
          serviceType: entry.serviceType,
          title: { equals: entry.title, mode: "insensitive" },
          countryCode: entry.countryCode?.toUpperCase() || null,
          institutionName: entry.institutionName ? { equals: entry.institutionName, mode: "insensitive" } : null,
        }, select: { id: true } });
        if (existing) { result.push({ row: sourceRow, status: "SKIPPED", message: "Matching research already exists." }); continue; }
        await this.create(identity, entry);
        result.push({ row: sourceRow, status: "IMPORTED" });
      } catch (error) {
        result.push({ row: sourceRow, status: "ERROR", message: error instanceof Error ? error.message : "Could not import row." });
      }
    }
    return {
      total: entries.length,
      imported: result.filter((row) => row.status === "IMPORTED").length,
      skipped: result.filter((row) => row.status === "SKIPPED").length,
      failed: result.filter((row) => row.status === "ERROR").length,
      rows: result,
    };
  }

  async update(id: string, dto: UpdateResearchEntryDto) {
    this.validateTuition(dto);
    const current = await this.prisma.researchEntry.findUnique({ where: { id }, select: { id: true, verifiedAt: true, organizationId: true } });
    if (!current) throw new NotFoundException("Research record not found.");
    if (dto.ownerId) await this.ensureActiveMember(dto.ownerId);
    const organizationId = dto.institutionName !== undefined || dto.countryCode !== undefined || dto.sourceUrl !== undefined
      ? await this.resolveInstitution(dto.institutionName, dto.countryCode, dto.sourceUrl, dto.serviceType)
      : current.organizationId;
    return this.prisma.researchEntry.update({
      where: { id },
      data: {
        serviceType: dto.serviceType, title: dto.title, institutionName: dto.institutionName || null, organizationId,
        countryCode: dto.countryCode?.toUpperCase() || null, subjectArea: dto.subjectArea || null, degreeLevel: dto.degreeLevel || null,
        intake: dto.intake || null, programDuration: dto.programDuration || null, studyOptions: dto.studyOptions || null, programDelivery: dto.programDelivery || null,
        tuitionAmount: dto.tuitionAmount ?? null, tuitionMinAmount: dto.tuitionMinAmount ?? null, tuitionMaxAmount: dto.tuitionMaxAmount ?? null,
        tuitionCurrency: dto.tuitionCurrency?.toUpperCase() || null, tuitionBasis: dto.tuitionBasis || null, tuitionNotes: dto.tuitionNotes || null,
        applicationFeeAmount: dto.applicationFeeAmount ?? null, applicationFeeCurrency: dto.applicationFeeCurrency?.toUpperCase() || null, applicationFeeNotes: dto.applicationFeeNotes || null,
        applicationDeadlines: dto.applicationDeadlines || null, otherFees: dto.otherFees || null,
        admissionRequirements: dto.admissionRequirements || null, scholarshipAvailable: dto.scholarshipAvailable || null, fundingNotes: dto.fundingNotes || null, notes: dto.notes || null,
        sourceUrl: dto.sourceUrl || null, status: dto.status ?? ResearchStatus.TO_VERIFY,
        verifiedAt: dto.verifiedAt ? new Date(dto.verifiedAt) : dto.status === ResearchStatus.VERIFIED ? (current.verifiedAt ?? new Date()) : null,
        ownerId: dto.ownerId || null,
        fundingOptions: { deleteMany: {}, ...(dto.fundingOptions?.length ? { create: dto.fundingOptions.map((option) => ({
          name: option.name, type: option.type, amount: option.amount ?? null, currency: option.currency?.toUpperCase() || null,
          eligibility: option.eligibility || null, deadline: option.deadline ? new Date(`${option.deadline.slice(0, 10)}T00:00:00.000Z`) : null,
          sourceUrl: option.sourceUrl || null,
        })) } : {}) },
      }, include,
    });
  }

  private async ensureActiveMember(id: string) {
    const member = await this.prisma.userProfile.findFirst({ where: { id, isActive: true }, select: { id: true } });
    if (!member) throw new BadRequestException("Research owner must be an active team member.");
  }

  private async resolveInstitution(name: string | undefined, country: string | undefined, website: string | undefined, serviceType: CrmServiceType) {
    const institution = name?.trim();
    if (!institution) return null;
    const existing = await this.prisma.organization.findFirst({ where: { name: { equals: institution, mode: "insensitive" } }, select: { id: true } });
    if (existing) return existing.id;
    return (await this.prisma.organization.create({ data: {
      name: institution, type: serviceType === CrmServiceType.STUDY_ABROAD ? OrganizationType.UNIVERSITY : OrganizationType.EDUCATION_PROVIDER,
      countryCode: (country || "GH").toUpperCase(), website: website || null,
    }, select: { id: true } })).id;
  }
}
