import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { OrganizationType, ProjectStatus, ServiceType, TaskPriority, TaskStatus, UserRole } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateTaskDto, UpdateTaskStatusDto } from "./tasks.dto.js";

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  listTasks(identity: AdminIdentity) {
    return this.prisma.task.findMany({
      where: identity.role === UserRole.ADMIN ? {} : { assignees: { some: { userId: identity.id } } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      },
    });
  }

  listAssignableMembers() {
    return this.prisma.userProfile.findMany({
      where: { isActive: true },
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, email: true, role: true },
    });
  }

  async createTask(identity: AdminIdentity, dto: CreateTaskDto) {
    if (identity.role !== UserRole.ADMIN) throw new ForbiddenException("Only workspace admins can create tasks.");
    const assigneeIds = [...new Set(dto.assigneeIds ?? [])];
    if (assigneeIds.length) {
      const members = await this.prisma.userProfile.findMany({ where: { id: { in: assigneeIds }, isActive: true }, select: { id: true } });
      if (members.length !== assigneeIds.length) throw new BadRequestException("One or more selected team members are unavailable.");
    }

    const projectId = dto.projectId ?? await this.getDefaultProjectId(identity.id);
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) throw new BadRequestException("Selected project was not found.");
    return this.prisma.task.create({
      data: {
        projectId,
        createdById: identity.id,
        title: dto.title,
        description: dto.description || null,
        priority: dto.priority ?? TaskPriority.NORMAL,
        dueDate: dto.dueDate ? new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`) : null,
        assignees: { create: assigneeIds.map((userId) => ({ userId })) },
      },
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      },
    });
  }

  async createCaseTask(identity: AdminIdentity, caseId: string, dto: CreateTaskDto) {
    const studentCase = await this.prisma.studentCase.findUnique({ where: { id: caseId }, select: { id: true, fullName: true, ownerId: true } });
    if (!studentCase) throw new NotFoundException("Student case not found.");
    if (identity.role !== UserRole.ADMIN && studentCase.ownerId !== identity.id) {
      throw new ForbiddenException("Only the case owner or a workspace admin can create follow-up tasks.");
    }

    const assigneeIds = identity.role === UserRole.ADMIN
      ? [...new Set(dto.assigneeIds?.length ? dto.assigneeIds : [studentCase.ownerId ?? identity.id])]
      : [identity.id];
    const members = await this.prisma.userProfile.findMany({ where: { id: { in: assigneeIds }, isActive: true }, select: { id: true } });
    if (members.length !== assigneeIds.length) throw new BadRequestException("One or more selected team members are unavailable.");

    const projectId = dto.projectId ?? await this.getDefaultProjectId(identity.id);
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) throw new BadRequestException("Selected project was not found.");

    return this.prisma.task.create({
      data: {
        projectId,
        studentCaseId: studentCase.id,
        createdById: identity.id,
        title: dto.title,
        description: dto.description || null,
        priority: dto.priority ?? TaskPriority.NORMAL,
        dueDate: dto.dueDate ? new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`) : null,
        assignees: { create: assigneeIds.map((userId) => ({ userId })) },
      },
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      },
    });
  }

  async updateStatus(identity: AdminIdentity, id: string, dto: UpdateTaskStatusDto) {
    const task = await this.prisma.task.findUnique({ where: { id }, include: { assignees: { select: { userId: true } } } });
    if (!task) throw new NotFoundException("Task not found.");
    if (identity.role !== UserRole.ADMIN && !task.assignees.some((assignee) => assignee.userId === identity.id)) {
      throw new ForbiddenException("You can only update tasks assigned to you.");
    }

    return this.prisma.task.update({
      where: { id },
      data: { status: dto.status },
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      },
    });
  }

  private async getDefaultProjectId(ownerId: string): Promise<string> {
    return this.prisma.$transaction(async (transaction) => {
      let organization = await transaction.organization.findFirst({
        where: { name: "BTF Internal Workspace", type: OrganizationType.OTHER },
        select: { id: true },
      });
      if (!organization) {
        organization = await transaction.organization.create({
          data: { name: "BTF Internal Workspace", type: OrganizationType.OTHER, countryCode: "GH", notes: "Internal workspace organization for team tasks." },
          select: { id: true },
        });
      }

      let project = await transaction.project.findFirst({
        where: { organizationId: organization.id, name: "BTF Team Tasks" },
        select: { id: true },
      });
      if (!project) {
        project = await transaction.project.create({
          data: {
            organizationId: organization.id,
            ownerId,
            name: "BTF Team Tasks",
            serviceType: ServiceType.OTHER,
            status: ProjectStatus.ACTIVE,
            description: "Shared internal work managed by the BTF team.",
          },
          select: { id: true },
        });
      }
      return project.id;
    });
  }
}
