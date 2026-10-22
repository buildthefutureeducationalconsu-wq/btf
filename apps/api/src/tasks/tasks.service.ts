import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { existsSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { basename, join } from "node:path";
import { OrganizationType, ProjectStatus, ServiceType, TaskPriority, TaskStatus, UserRole, Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateTaskCommentDto, CreateTaskDto, CreateTaskSubtaskDto, CreateTaskTimeEntryDto, UpdateTaskDto, UpdateTaskStatusDto, UpdateTaskSubtaskDto } from "./tasks.dto.js";
import { TASK_UPLOADS_DIR } from "./tasks.storage.js";

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  listTasks(identity: AdminIdentity) {
    return this.prisma.task.findMany({
      where: {},
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
        subtasks: { orderBy: { position: "asc" } },
        _count: { select: { attachments: true, comments: true } },
      },
    });
  }

  async getTask(identity: AdminIdentity, id: string) {
    await this.ensureTaskAccess(identity, id);
    return this.prisma.task.findUniqueOrThrow({ where: { id }, include: {
      project: { select: { id: true, name: true } }, studentCase: { select: { id: true, fullName: true } },
      createdBy: { select: { id: true, displayName: true } },
      assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, displayName: true } } } },
      subtasks: { orderBy: { position: "asc" } },
      attachments: { orderBy: { createdAt: "desc" }, include: { createdBy: { select: { id: true, displayName: true } } } },
      activities: { orderBy: { createdAt: "desc" }, include: { actor: { select: { id: true, displayName: true } } } },
      timeEntries: { orderBy: { createdAt: "desc" }, include: { user: { select: { id: true, displayName: true } } } },
    } });
  }

  async updateTask(identity: AdminIdentity, id: string, dto: UpdateTaskDto) {
    await this.ensureTaskAccess(identity, id);
    const current = await this.prisma.task.findUniqueOrThrow({ where: { id } });
    const updated = await this.prisma.task.update({ where: { id }, data: {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.description !== undefined ? { description: dto.description || null } : {}),
      ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.dueDate !== undefined ? { dueDate: dto.dueDate ? new Date(`${dto.dueDate.slice(0, 10)}T00:00:00.000Z`) : null } : {}),
    }, include: { project: { select: { id: true, name: true } }, studentCase: { select: { id: true, fullName: true } }, createdBy: { select: { id: true, displayName: true } }, assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } }, subtasks: { orderBy: { position: "asc" } }, attachments: { orderBy: { createdAt: "desc" }, include: { createdBy: { select: { id: true, displayName: true } } } } } });

    if (dto.status && dto.status !== current.status) {
      await this.recordActivity(id, identity.id, "STATUS_CHANGED", `Changed status from ${current.status} to ${dto.status}`, { from: current.status, to: dto.status });
    }
    if (dto.priority && dto.priority !== current.priority) {
      await this.recordActivity(id, identity.id, "PRIORITY_CHANGED", `Changed priority from ${current.priority} to ${dto.priority}`, { from: current.priority, to: dto.priority });
    }
    if (dto.dueDate !== undefined) {
      const oldDue = current.dueDate ? current.dueDate.toISOString().slice(0, 10) : null;
      const newDue = dto.dueDate ? dto.dueDate.slice(0, 10) : null;
      if (oldDue !== newDue) {
        await this.recordActivity(id, identity.id, "DEADLINE_CHANGED", newDue ? `Updated deadline to ${newDue}` : "Removed deadline", { from: oldDue, to: newDue });
      }
    }
    if (dto.title && dto.title !== current.title) {
      await this.recordActivity(id, identity.id, "TITLE_UPDATED", `Renamed task to "${dto.title}"`);
    }
    if (dto.description !== undefined && dto.description !== current.description) {
      await this.recordActivity(id, identity.id, "DESCRIPTION_UPDATED", "Updated task description");
    }

    return updated;
  }

  async createSubtask(identity: AdminIdentity, taskId: string, dto: CreateTaskSubtaskDto) {
    await this.ensureTaskAccess(identity, taskId);
    const position = await this.prisma.taskSubtask.count({ where: { taskId } });
    const subtask = await this.prisma.taskSubtask.create({ data: { taskId, title: dto.title, position } });
    await this.recordActivity(taskId, identity.id, "SUBTASK_ADDED", `Added checklist item "${dto.title}"`);
    return subtask;
  }

  async updateSubtask(identity: AdminIdentity, taskId: string, subtaskId: string, dto: UpdateTaskSubtaskDto) {
    await this.ensureTaskAccess(identity, taskId);
    const subtask = await this.prisma.taskSubtask.findFirst({ where: { id: subtaskId, taskId }, select: { id: true, title: true, completed: true } });
    if (!subtask) throw new NotFoundException("Task checklist item not found.");
    const updated = await this.prisma.taskSubtask.update({ where: { id: subtaskId }, data: dto });
    if (dto.completed !== undefined && dto.completed !== subtask.completed) {
      await this.recordActivity(taskId, identity.id, "SUBTASK_TOGGLED", `${dto.completed ? "Completed" : "Reopened"} checklist item "${subtask.title}"`);
    }
    return updated;
  }

  async deleteSubtask(identity: AdminIdentity, taskId: string, subtaskId: string) {
    await this.ensureTaskAccess(identity, taskId);
    const subtask = await this.prisma.taskSubtask.findFirst({ where: { id: subtaskId, taskId }, select: { id: true, title: true } });
    if (!subtask) throw new NotFoundException("Task checklist item not found.");
    await this.prisma.taskSubtask.delete({ where: { id: subtaskId } });
    await this.recordActivity(taskId, identity.id, "SUBTASK_DELETED", `Removed checklist item "${subtask.title}"`);
    return { ok: true };
  }

  listAssignableMembers() {
    return this.prisma.userProfile.findMany({
      where: { isActive: true },
      orderBy: { displayName: "asc" },
      select: { id: true, displayName: true, email: true, role: true },
    });
  }

  async listComments(identity: AdminIdentity, taskId: string) {
    await this.ensureTaskAccess(identity, taskId);
    return this.prisma.taskComment.findMany({
      where: { taskId }, orderBy: { createdAt: "asc" },
      include: { author: { select: { id: true, displayName: true } } },
    });
  }

  async createComment(identity: AdminIdentity, taskId: string, dto: CreateTaskCommentDto) {
    await this.ensureTaskAccess(identity, taskId);
    return this.prisma.taskComment.create({
      data: { taskId, authorId: identity.id, body: dto.body },
      include: { author: { select: { id: true, displayName: true } } },
    });
  }

  async addAttachment(identity: AdminIdentity, taskId: string, file: Express.Multer.File) {
    await this.ensureTaskAccess(identity, taskId);
    let originalName = file.originalname;
    try {
      originalName = Buffer.from(file.originalname, "latin1").toString("utf8");
    } catch {
      originalName = file.originalname;
    }
    const attachment = await this.prisma.taskAttachment.create({
      data: {
        taskId,
        createdById: identity.id,
        fileName: originalName,
        fileSize: file.size,
        mimeType: file.mimetype || "application/octet-stream",
        storagePath: file.filename,
      },
      include: {
        createdBy: { select: { id: true, displayName: true } },
      },
    });
    await this.recordActivity(taskId, identity.id, "ATTACHMENT_ADDED", `Attached document "${originalName}"`);
    return attachment;
  }

  async listAttachments(identity: AdminIdentity, taskId: string) {
    await this.ensureTaskAccess(identity, taskId);
    return this.prisma.taskAttachment.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
      include: { createdBy: { select: { id: true, displayName: true } } },
    });
  }

  async getAttachmentForDownload(identity: AdminIdentity, taskId: string, attachmentId: string) {
    await this.ensureTaskAccess(identity, taskId);
    const attachment = await this.prisma.taskAttachment.findFirst({
      where: { id: attachmentId, taskId },
    });
    if (!attachment) throw new NotFoundException("Task attachment not found.");
    const safeFilename = basename(attachment.storagePath);
    const filePath = join(TASK_UPLOADS_DIR, safeFilename);
    if (!existsSync(filePath)) {
      throw new NotFoundException("Attachment file not found on server.");
    }
    return {
      filePath,
      fileName: attachment.fileName,
      mimeType: attachment.mimeType,
    };
  }

  async deleteAttachment(identity: AdminIdentity, taskId: string, attachmentId: string) {
    await this.ensureTaskAccess(identity, taskId);
    const attachment = await this.prisma.taskAttachment.findFirst({
      where: { id: attachmentId, taskId },
    });
    if (!attachment) throw new NotFoundException("Task attachment not found.");
    const safeFilename = basename(attachment.storagePath);
    const filePath = join(TASK_UPLOADS_DIR, safeFilename);
    if (existsSync(filePath)) {
      try {
        await unlink(filePath);
      } catch (err) {
        console.error("Failed to delete attachment file from disk:", err);
      }
    }
    await this.prisma.taskAttachment.delete({ where: { id: attachmentId } });
    await this.recordActivity(taskId, identity.id, "ATTACHMENT_DELETED", `Removed attachment "${attachment.fileName}"`);
    return { ok: true };
  }

  async listActivities(identity: AdminIdentity, taskId: string) {
    await this.ensureTaskAccess(identity, taskId);
    return this.prisma.taskActivity.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, displayName: true } },
      },
    });
  }

  private async recordActivity(taskId: string, actorId: string, action: string, details: string, metadata?: Prisma.InputJsonValue) {
    try {
      await this.prisma.taskActivity.create({
        data: {
          taskId,
          actorId,
          action,
          details,
          ...(metadata !== undefined ? { metadata } : {}),
        },
      });
    } catch (err) {
      console.error("Failed to record task activity:", err);
    }
  }

  async createTimeEntry(identity: AdminIdentity, taskId: string, dto: CreateTaskTimeEntryDto) {
    await this.ensureTaskAccess(identity, taskId);
    if (dto.durationMinutes <= 0) {
      throw new BadRequestException("Duration must be at least 1 minute.");
    }
    const entry = await this.prisma.taskTimeEntry.create({
      data: {
        taskId,
        userId: identity.id,
        durationMinutes: dto.durationMinutes,
        description: dto.description || null,
        startedAt: dto.startedAt ? new Date(dto.startedAt) : null,
        endedAt: dto.endedAt ? new Date(dto.endedAt) : null,
      },
      include: {
        user: { select: { id: true, displayName: true } },
      },
    });

    const hours = Math.floor(dto.durationMinutes / 60);
    const mins = dto.durationMinutes % 60;
    const durStr = hours > 0 ? (mins > 0 ? `${hours}h ${mins}m` : `${hours}h`) : `${mins}m`;
    const descStr = dto.description ? `: "${dto.description}"` : "";
    await this.recordActivity(taskId, identity.id, "TIME_LOGGED", `Logged ${durStr} of tracked time${descStr}`, {
      durationMinutes: dto.durationMinutes,
    });

    return entry;
  }

  async listTimeEntries(identity: AdminIdentity, taskId: string) {
    await this.ensureTaskAccess(identity, taskId);
    return this.prisma.taskTimeEntry.findMany({
      where: { taskId },
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, displayName: true } },
      },
    });
  }

  async deleteTimeEntry(identity: AdminIdentity, taskId: string, entryId: string) {
    await this.ensureTaskAccess(identity, taskId);
    const entry = await this.prisma.taskTimeEntry.findFirst({
      where: { id: entryId, taskId },
    });
    if (!entry) throw new NotFoundException("Time entry not found.");
    if (identity.role !== UserRole.ADMIN && entry.userId !== identity.id) {
      throw new ForbiddenException("You can only delete your own time entries.");
    }
    await this.prisma.taskTimeEntry.delete({ where: { id: entryId } });
    await this.recordActivity(taskId, identity.id, "TIME_DELETED", `Removed time log of ${entry.durationMinutes}m`);
    return { ok: true };
  }

  private async ensureTaskAccess(identity: AdminIdentity, taskId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true },
    });
    if (!task) throw new NotFoundException("Task not found.");
  }

  async createTask(identity: AdminIdentity, dto: CreateTaskDto) {
    const assigneeIds = [...new Set(dto.assigneeIds ?? [])];
    if (assigneeIds.length) {
      const members = await this.prisma.userProfile.findMany({ where: { id: { in: assigneeIds }, isActive: true }, select: { id: true } });
      if (members.length !== assigneeIds.length) throw new BadRequestException("One or more selected team members are unavailable.");
    }

    const projectId = dto.projectId ?? await this.getDefaultProjectId(identity.id);
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) throw new BadRequestException("Selected project was not found.");
    const task = await this.prisma.task.create({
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
    await this.recordActivity(task.id, identity.id, "TASK_CREATED", "Created this task");
    return task;
  }

  async createCaseTask(identity: AdminIdentity, caseId: string, dto: CreateTaskDto) {
    const studentCase = await this.prisma.studentCase.findUnique({ where: { id: caseId }, select: { id: true, fullName: true, ownerId: true } });
    if (!studentCase) throw new NotFoundException("Student case not found.");

    const assigneeIds = dto.assigneeIds?.length
      ? [...new Set(dto.assigneeIds)]
      : [studentCase.ownerId ?? identity.id];
    const members = await this.prisma.userProfile.findMany({ where: { id: { in: assigneeIds }, isActive: true }, select: { id: true } });
    if (members.length !== assigneeIds.length) throw new BadRequestException("One or more selected team members are unavailable.");

    const projectId = dto.projectId ?? await this.getDefaultProjectId(identity.id);
    const project = await this.prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) throw new BadRequestException("Selected project was not found.");

    const task = await this.prisma.task.create({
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
    await this.recordActivity(task.id, identity.id, "TASK_CREATED", `Created follow-up task for case ${studentCase.fullName}`);
    return task;
  }

  async updateStatus(identity: AdminIdentity, id: string, dto: UpdateTaskStatusDto) {
    const task = await this.prisma.task.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!task) throw new NotFoundException("Task not found.");

    const updated = await this.prisma.task.update({
      where: { id },
      data: { status: dto.status },
      include: {
        project: { select: { id: true, name: true } },
        studentCase: { select: { id: true, fullName: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
      },
    });

    if (task.status !== dto.status) {
      await this.recordActivity(id, identity.id, "STATUS_CHANGED", `Changed status from ${task.status} to ${dto.status}`, { from: task.status, to: dto.status });
    }

    return updated;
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
