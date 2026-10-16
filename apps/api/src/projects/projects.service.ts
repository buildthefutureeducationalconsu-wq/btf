import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { OrganizationType, ProjectStatus } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateProjectDto, UpdateProjectDto } from "./projects.dto.js";

const projectListInclude = {
  organization: { select: { id: true, name: true, type: true, countryCode: true } },
  owner: { select: { id: true, displayName: true, email: true } },
  _count: { select: { tasks: true } },
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  listProjects() {
    return this.prisma.project.findMany({
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      include: projectListInclude,
    });
  }

  async projectOptions() {
    const [organizations, members] = await Promise.all([
      this.prisma.organization.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
      this.prisma.userProfile.findMany({ where: { isActive: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true, email: true, role: true } }),
    ]);
    return { organizations, members };
  }

  async getProject(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        ...projectListInclude,
        tasks: {
          orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
          include: {
            createdBy: { select: { id: true, displayName: true } },
            assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
          },
        },
      },
    });
    if (!project) throw new NotFoundException("Project not found.");
    return project;
  }

  async createProject(identity: AdminIdentity, dto: CreateProjectDto) {
    const ownerId = dto.ownerId ?? identity.id;
    await this.ensureActiveOwner(ownerId);
    const { startDate, dueDate } = this.validateDates(dto.startDate, dto.dueDate);
    const organizationId = await this.resolveOrganization(dto);

    return this.prisma.project.create({
      data: {
        organizationId,
        ownerId,
        name: dto.name,
        serviceType: dto.serviceType,
        description: dto.description || null,
        status: dto.status ?? ProjectStatus.PLANNED,
        startDate,
        dueDate,
      },
      include: projectListInclude,
    });
  }

  async updateProject(id: string, dto: UpdateProjectDto) {
    const current = await this.prisma.project.findUnique({ where: { id }, select: { id: true, startDate: true, dueDate: true } });
    if (!current) throw new NotFoundException("Project not found.");
    if (dto.ownerId) await this.ensureActiveOwner(dto.ownerId);

    const startDateInput = dto.startDate === undefined ? current.startDate?.toISOString().slice(0, 10) : dto.startDate;
    const dueDateInput = dto.dueDate === undefined ? current.dueDate?.toISOString().slice(0, 10) : dto.dueDate;
    const dates = this.validateDates(startDateInput, dueDateInput);

    return this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description || null } : {}),
        ...(dto.serviceType !== undefined ? { serviceType: dto.serviceType } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.ownerId !== undefined ? { ownerId: dto.ownerId } : {}),
        ...(dto.startDate !== undefined ? { startDate: dates.startDate } : {}),
        ...(dto.dueDate !== undefined ? { dueDate: dates.dueDate } : {}),
      },
      include: projectListInclude,
    });
  }

  private async ensureActiveOwner(ownerId: string): Promise<void> {
    const owner = await this.prisma.userProfile.findFirst({ where: { id: ownerId, isActive: true }, select: { id: true } });
    if (!owner) throw new BadRequestException("Project owner must be an active team member.");
  }

  private async resolveOrganization(dto: CreateProjectDto): Promise<string> {
    if (dto.organizationId) {
      const organization = await this.prisma.organization.findUnique({ where: { id: dto.organizationId }, select: { id: true } });
      if (!organization) throw new BadRequestException("Selected organization was not found.");
      return organization.id;
    }

    if (dto.organizationName) {
      const existing = await this.prisma.organization.findFirst({
        where: { name: { equals: dto.organizationName, mode: "insensitive" } },
        select: { id: true },
      });
      if (existing) return existing.id;
      const created = await this.prisma.organization.create({
        data: { name: dto.organizationName, type: dto.organizationType ?? OrganizationType.OTHER, countryCode: "GH" },
        select: { id: true },
      });
      return created.id;
    }

    const internalName = "BTF Internal Workspace";
    const existing = await this.prisma.organization.findFirst({
      where: { name: internalName, type: OrganizationType.OTHER },
      select: { id: true },
    });
    if (existing) return existing.id;
    return (await this.prisma.organization.create({
      data: { name: internalName, type: OrganizationType.OTHER, countryCode: "GH", notes: "Internal workspace organization." },
      select: { id: true },
    })).id;
  }

  private validateDates(start?: string | null, due?: string | null): { startDate: Date | null; dueDate: Date | null } {
    const startDate = start ? new Date(`${start.slice(0, 10)}T00:00:00.000Z`) : null;
    const dueDate = due ? new Date(`${due.slice(0, 10)}T00:00:00.000Z`) : null;
    if (startDate && dueDate && dueDate < startDate) throw new BadRequestException("Due date cannot be before the start date.");
    return { startDate, dueDate };
  }
}
