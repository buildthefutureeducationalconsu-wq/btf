import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { unlink } from "node:fs/promises";
import { basename } from "node:path";
import { OrganizationType, ProjectStatus, ServiceType, TaskPriority, TaskStatus, UserRole, Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import type { CreateTaskCommentDto, CreateTaskDto, CreateTaskSubtaskDto, CreateTaskTimeEntryDto, UpdateTaskDto, UpdateTaskStatusDto, UpdateTaskSubtaskDto } from "./tasks.dto.js";
import {
  findLocalAttachmentFile,
  getRemoteAttachmentUrl,
  isCloudinaryConfigured,
  isRemoteStoragePath,
  uploadToCloudinary,
  deleteFromCloudinary,
} from "./tasks.storage.js";
import { MailService } from "../mail/mail.service.js";

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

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
        timeEntries: {
          orderBy: { createdAt: "desc" },
          include: { user: { select: { id: true, displayName: true, email: true } } },
        },
        _count: { select: { attachments: true, comments: true } },
      },
    });
  }

  async getExecutiveReport(identity: AdminIdentity) {
    const [tasks, cases, timeEntries, projects] = await Promise.all([
      this.prisma.task.findMany({
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        include: {
          project: { select: { id: true, name: true } },
          studentCase: { select: { id: true, fullName: true } },
          createdBy: { select: { id: true, displayName: true } },
          assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
          subtasks: { select: { id: true, completed: true } },
          timeEntries: {
            select: { durationMinutes: true, createdAt: true, user: { select: { displayName: true } } },
          },
        },
      }),
      this.prisma.studentCase.findMany({
        orderBy: [{ updatedAt: "desc" }],
        include: {
          owner: { select: { id: true, displayName: true, email: true } },
          programs: { select: { id: true, status: true, researchEntry: { select: { institutionName: true, title: true } } } },
          tasks: { select: { id: true, status: true, title: true, priority: true } },
        },
      }),
      this.prisma.taskTimeEntry.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { id: true, displayName: true, email: true } },
          task: {
            select: {
              id: true,
              title: true,
              project: { select: { name: true } },
              studentCase: { select: { fullName: true } },
            },
          },
        },
      }),
      this.prisma.project.findMany({
        select: { id: true, name: true, status: true, _count: { select: { tasks: true } } },
      }),
    ]);

    const totalMinutesLogged = timeEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
    const completedTasks = tasks.filter((t) => t.status === "READY").length;
    const overdueTasks = tasks.filter((t) => t.dueDate && t.status !== "READY" && t.dueDate.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)).length;

    return {
      summary: {
        totalCases: cases.length,
        activeCases: cases.filter((c) => c.stage !== "CLOSED" && c.stage !== "ENROLLED").length,
        enrolledCases: cases.filter((c) => c.stage === "ENROLLED").length,
        totalTasks: tasks.length,
        completedTasks,
        completionRate: tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0,
        overdueTasks,
        totalMinutesLogged,
        totalHoursLogged: Math.round((totalMinutesLogged / 60) * 10) / 10,
        totalProjects: projects.length,
      },
      cases,
      tasks,
      timeEntries,
      projects,
    };
  }

  async getNotificationsFeed(identity: AdminIdentity) {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [overdueAndUpcomingTasks, recentActivities, recentCases] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          dueDate: { lte: in24Hours },
          status: { not: TaskStatus.READY },
          ...(identity.role === UserRole.STAFF
            ? { assignees: { some: { userId: identity.id } } }
            : {}),
        },
        orderBy: { dueDate: "asc" },
        take: 15,
        include: {
          project: { select: { id: true, name: true } },
          studentCase: { select: { id: true, fullName: true } },
        },
      }),

      this.prisma.taskActivity.findMany({
        where: {
          createdAt: { gte: sevenDaysAgo },
          actorId: { not: identity.id },
          ...(identity.role === UserRole.STAFF
            ? {
                task: {
                  OR: [
                    { assignees: { some: { userId: identity.id } } },
                    { createdById: identity.id },
                  ],
                },
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          actor: { select: { id: true, displayName: true } },
          task: { select: { id: true, title: true, project: { select: { name: true } } } },
        },
      }),

      this.prisma.studentCase.findMany({
        where: {
          updatedAt: { gte: sevenDaysAgo },
          ...(identity.role === UserRole.STAFF
            ? {
                OR: [
                  { ownerId: identity.id },
                  { tasks: { some: { assignees: { some: { userId: identity.id } } } } },
                ],
              }
            : {}),
        },
        orderBy: { updatedAt: "desc" },
        take: 10,
        include: {
          owner: { select: { displayName: true } },
        },
      }),
    ]);

    const notifications: Array<{
      id: string;
      type: "DEADLINE_OVERDUE" | "DEADLINE_WARNING" | "TASK_ACTIVITY" | "CASE_UPDATE";
      title: string;
      message: string;
      link: string;
      urgency: "HIGH" | "NORMAL" | "LOW";
      createdAt: string;
    }> = [];

    for (const task of overdueAndUpcomingTasks) {
      if (!task.dueDate) continue;
      const isOverdue = task.dueDate.toISOString().slice(0, 10) < now.toISOString().slice(0, 10);
      if (isOverdue) {
        notifications.push({
          id: `overdue-${task.id}`,
          type: "DEADLINE_OVERDUE",
          title: `Overdue: ${task.title}`,
          message: `Due on ${task.dueDate.toISOString().slice(0, 10)} (${task.project.name})`,
          link: `/admin/tasks/${task.id}`,
          urgency: "HIGH",
          createdAt: task.dueDate.toISOString(),
        });
      } else {
        notifications.push({
          id: `upcoming-${task.id}`,
          type: "DEADLINE_WARNING",
          title: `Due within 24h: ${task.title}`,
          message: `Due on ${task.dueDate.toISOString().slice(0, 10)} (${task.project.name})`,
          link: `/admin/tasks/${task.id}`,
          urgency: "HIGH",
          createdAt: new Date().toISOString(),
        });
      }
    }

    for (const act of recentActivities) {
      notifications.push({
        id: `activity-${act.id}`,
        type: "TASK_ACTIVITY",
        title: `${act.actor.displayName} ${act.action.replace(/_/g, " ").toLowerCase()}`,
        message: `${act.details} on "${act.task.title}"`,
        link: `/admin/tasks/${act.task.id}`,
        urgency: "NORMAL",
        createdAt: act.createdAt.toISOString(),
      });
    }

    for (const sc of recentCases) {
      notifications.push({
        id: `case-${sc.id}-${sc.updatedAt.getTime()}`,
        type: "CASE_UPDATE",
        title: `Case updated: ${sc.fullName}`,
        message: `Stage: ${sc.stage} · Advisor: ${sc.owner?.displayName || "Unassigned"}`,
        link: `/admin/cases/${sc.id}`,
        urgency: "NORMAL",
        createdAt: sc.updatedAt.toISOString(),
      });
    }

    return notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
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

    let storagePath = file.filename;

    if (isCloudinaryConfigured()) {
      // When Cloudinary is configured the server disk is treated as temporary
      // (it is wiped on redeploy), so a failed upload is an error, not a fallback.
      try {
        const uploaded = await uploadToCloudinary(file.path, originalName);
        storagePath = uploaded.storagePath;
      } catch (err) {
        console.error("Cloudinary upload failed:", err);
        const reason =
          (err as { message?: string; error?: { message?: string } })?.error?.message ??
          (err as { message?: string })?.message;
        throw new BadRequestException(
          reason ? `Could not store the file: ${reason}` : "Could not store the file. Please try again.",
        );
      } finally {
        await unlink(file.path).catch(() => undefined);
      }
    }

    const attachment = await this.prisma.taskAttachment.create({
      data: {
        taskId,
        createdById: identity.id,
        fileName: originalName,
        fileSize: file.size,
        mimeType: file.mimetype || "application/octet-stream",
        storagePath,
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

    // Cloudinary (signed server-side URL, never sent to the client)
    if (isRemoteStoragePath(attachment.storagePath)) {
      return {
        url: getRemoteAttachmentUrl(attachment.storagePath),
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
      };
    }

    // Local disk file
    const safeFilename = basename(attachment.storagePath);
    const filePath = findLocalAttachmentFile(safeFilename);
    if (!filePath) {
      throw new NotFoundException(
        `The file "${attachment.fileName}" is not currently available on the server. Please re-upload it or connect Cloudinary storage.`,
      );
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

    if (isRemoteStoragePath(attachment.storagePath)) {
      try {
        await deleteFromCloudinary(attachment.storagePath);
      } catch (err) {
        console.error("Failed to delete attachment from Cloudinary:", err);
      }
    } else {
      const safeFilename = basename(attachment.storagePath);
      const filePath = findLocalAttachmentFile(safeFilename);
      if (filePath) {
        try {
          await unlink(filePath);
        } catch (err) {
          console.error("Failed to delete attachment file from disk:", err);
        }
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

    for (const assignee of task.assignees) {
      if (assignee.userId !== identity.id && assignee.user?.email) {
        void this.mailService.sendTaskAssignmentEmail({
          assigneeName: assignee.user.displayName,
          assigneeEmail: assignee.user.email,
          assignedByName: identity.displayName,
          taskId: task.id,
          taskTitle: task.title,
          taskPriority: task.priority,
          dueDate: task.dueDate,
          projectName: task.project?.name,
          studentCaseName: task.studentCase?.fullName,
        });
      }
    }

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

    for (const assignee of task.assignees) {
      if (assignee.userId !== identity.id && assignee.user?.email) {
        void this.mailService.sendTaskAssignmentEmail({
          assigneeName: assignee.user.displayName,
          assigneeEmail: assignee.user.email,
          assignedByName: identity.displayName,
          taskId: task.id,
          taskTitle: task.title,
          taskPriority: task.priority,
          dueDate: task.dueDate,
          projectName: task.project?.name,
          studentCaseName: task.studentCase?.fullName,
        });
      }
    }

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

  async checkAndSendDeadlineAlerts(): Promise<{ checked: number; alerted: number }> {
    const now = new Date();
    const thresholdDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const pastThreshold = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const eligibleTasks = await this.prisma.task.findMany({
      where: {
        dueDate: {
          gte: pastThreshold,
          lte: thresholdDate,
        },
        status: { not: TaskStatus.READY },
        OR: [
          { lastDeadlineAlertSentAt: null },
          { lastDeadlineAlertSentAt: { lt: new Date(now.getTime() - 20 * 60 * 60 * 1000) } },
        ],
      },
      include: {
        project: { select: { name: true } },
        studentCase: { select: { fullName: true } },
        assignees: {
          include: {
            user: { select: { id: true, displayName: true, email: true, preferences: true } },
          },
        },
      },
    });

    let alertedCount = 0;

    for (const task of eligibleTasks) {
      if (!task.dueDate) continue;

      const isOverdue = task.dueDate.getTime() < now.getTime();
      const diffMs = task.dueDate.getTime() - now.getTime();
      const hoursRemaining = Math.max(0, Math.round(diffMs / (60 * 60 * 1000)));

      let taskAlerted = false;

      for (const assignee of task.assignees) {
        const user = assignee.user;
        if (!user || !user.email) continue;

        const prefs = (user.preferences as Record<string, any>) || {};
        if (prefs.emailDigestEnabled === false) continue;

        const sent = await this.mailService.sendTaskDeadlineAlertEmail({
          recipientName: user.displayName,
          recipientEmail: user.email,
          taskId: task.id,
          taskTitle: task.title,
          taskPriority: task.priority,
          dueDate: task.dueDate,
          hoursRemaining,
          isOverdue,
          projectName: task.project?.name,
          studentCaseName: task.studentCase?.fullName,
        });

        if (sent) taskAlerted = true;
      }

      if (taskAlerted) {
        alertedCount++;
        await this.prisma.task.update({
          where: { id: task.id },
          data: { lastDeadlineAlertSentAt: now },
        });
      }
    }

    return { checked: eligibleTasks.length, alerted: alertedCount };
  }

  async sendTaskReminder(identity: AdminIdentity, taskId: string): Promise<{ success: boolean; count: number }> {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: { select: { name: true } },
        studentCase: { select: { fullName: true } },
        assignees: {
          include: {
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
      },
    });
    if (!task) throw new NotFoundException("Task not found.");
    if (!task.dueDate) throw new BadRequestException("Task does not have a due date.");

    const now = new Date();
    const isOverdue = task.dueDate.getTime() < now.getTime();
    const diffMs = task.dueDate.getTime() - now.getTime();
    const hoursRemaining = Math.max(0, Math.round(diffMs / (60 * 60 * 1000)));

    let sentCount = 0;
    for (const assignee of task.assignees) {
      if (!assignee.user?.email) continue;
      const sent = await this.mailService.sendTaskDeadlineAlertEmail({
        recipientName: assignee.user.displayName,
        recipientEmail: assignee.user.email,
        taskId: task.id,
        taskTitle: task.title,
        taskPriority: task.priority,
        dueDate: task.dueDate,
        hoursRemaining,
        isOverdue,
        projectName: task.project?.name,
        studentCaseName: task.studentCase?.fullName,
      });
      if (sent) sentCount++;
    }

    if (sentCount > 0) {
      await this.prisma.task.update({
        where: { id: taskId },
        data: { lastDeadlineAlertSentAt: now },
      });
      await this.recordActivity(
        taskId,
        identity.id,
        "STATUS_CHANGED",
        `Sent email deadline reminders to ${sentCount} assignee(s)`,
      );
    }

    return { success: sentCount > 0, count: sentCount };
  }
}
