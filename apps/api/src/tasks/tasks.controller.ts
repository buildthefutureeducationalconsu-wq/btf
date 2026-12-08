import { BadGatewayException, BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, Res, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Readable } from "node:stream";
import type { Response } from "express";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { CreateTaskCommentDto, CreateTaskDto, CreateTaskSubtaskDto, CreateTaskTimeEntryDto, UpdateTaskDto, UpdateTaskStatusDto, UpdateTaskSubtaskDto } from "./tasks.dto.js";
import { TasksService } from "./tasks.service.js";
import { taskAttachmentStorage } from "./tasks.storage.js";

@Controller("tasks")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("TASKS")
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  listTasks(@Req() request: AdminRequest) {
    return this.tasksService.listTasks(request.adminIdentity!);
  }

  @Get("members")
  listAssignableMembers() {
    return this.tasksService.listAssignableMembers();
  }

  @Get("reports/executive")
  getExecutiveReport(@Req() request: AdminRequest) {
    return this.tasksService.getExecutiveReport(request.adminIdentity!);
  }

  @Get("notifications/feed")
  getNotificationsFeed(@Req() request: AdminRequest) {
    return this.tasksService.getNotificationsFeed(request.adminIdentity!);
  }

  @Post("notifications/check-deadlines")
  checkDeadlines() {
    return this.tasksService.checkAndSendDeadlineAlerts();
  }

  @Post(":id/send-reminder")
  sendReminder(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.sendTaskReminder(request.adminIdentity!, id);
  }

  @Get(":id")
  getTask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.getTask(request.adminIdentity!, id);
  }

  @Get(":id/comments")
  listComments(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.listComments(request.adminIdentity!, id);
  }

  @Get(":id/activities")
  listActivities(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.listActivities(request.adminIdentity!, id);
  }

  @Post(":id/comments")
  createComment(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: CreateTaskCommentDto) {
    return this.tasksService.createComment(request.adminIdentity!, id, dto);
  }

  @Get(":id/attachments")
  listAttachments(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.listAttachments(request.adminIdentity!, id);
  }

  @Post(":id/attachments")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: taskAttachmentStorage,
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  uploadAttachment(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException("No file provided.");
    return this.tasksService.addAttachment(request.adminIdentity!, id, file);
  }

  @Get(":id/attachments/:attachmentId/download")
  async downloadAttachment(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Param("attachmentId", new ParseUUIDPipe()) attachmentId: string,
    @Res() res: Response,
  ) {
    const attachment = await this.tasksService.getAttachmentForDownload(
      request.adminIdentity!,
      id,
      attachmentId,
    );

    if (attachment.url) {
      // The URL may be signed, so it is fetched here and never redirected to.
      let upstream: globalThis.Response;
      try {
        upstream = await fetch(attachment.url);
      } catch (err) {
        console.error("Attachment fetch from storage failed:", err);
        throw new BadGatewayException("Could not reach file storage. Please try again.");
      }
      if (!upstream.ok || !upstream.body) {
        console.error(`Attachment fetch from storage returned ${upstream.status} for attachment ${attachmentId}`);
        throw new BadGatewayException("Could not retrieve the file from storage.");
      }
      res.setHeader("Content-Type", attachment.mimeType || "application/octet-stream");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${encodeURIComponent(attachment.fileName)}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
      );
      return Readable.fromWeb(upstream.body as import("node:stream/web").ReadableStream).pipe(res);
    }

    if (attachment.filePath) {
      return res.download(attachment.filePath, attachment.fileName, (err) => {
        if (err && !res.headersSent) {
          res.status(500).json({ message: "Could not download file." });
        }
      });
    }

    throw new NotFoundException("Attachment file not found.");
  }

  @Delete(":id/attachments/:attachmentId")
  deleteAttachment(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Param("attachmentId", new ParseUUIDPipe()) attachmentId: string,
  ) {
    return this.tasksService.deleteAttachment(request.adminIdentity!, id, attachmentId);
  }

  @Patch(":id")
  updateTask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.updateTask(request.adminIdentity!, id, dto);
  }

  @Post(":id/subtasks")
  createSubtask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: CreateTaskSubtaskDto) {
    return this.tasksService.createSubtask(request.adminIdentity!, id, dto);
  }

  @Patch(":id/subtasks/:subtaskId")
  updateSubtask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Param("subtaskId", new ParseUUIDPipe()) subtaskId: string, @Body() dto: UpdateTaskSubtaskDto) {
    return this.tasksService.updateSubtask(request.adminIdentity!, id, subtaskId, dto);
  }

  @Delete(":id/subtasks/:subtaskId")
  deleteSubtask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Param("subtaskId", new ParseUUIDPipe()) subtaskId: string) {
    return this.tasksService.deleteSubtask(request.adminIdentity!, id, subtaskId);
  }

  @Post()
  createTask(@Req() request: AdminRequest, @Body() dto: CreateTaskDto) {
    return this.tasksService.createTask(request.adminIdentity!, dto);
  }

  @Patch(":id/status")
  updateStatus(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateTaskStatusDto) {
    return this.tasksService.updateStatus(request.adminIdentity!, id, dto);
  }

  @Get(":id/time-entries")
  listTimeEntries(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.tasksService.listTimeEntries(request.adminIdentity!, id);
  }

  @Post(":id/time-entries")
  createTimeEntry(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTaskTimeEntryDto,
  ) {
    return this.tasksService.createTimeEntry(request.adminIdentity!, id, dto);
  }

  @Delete(":id/time-entries/:entryId")
  deleteTimeEntry(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Param("entryId", new ParseUUIDPipe()) entryId: string,
  ) {
    return this.tasksService.deleteTimeEntry(request.adminIdentity!, id, entryId);
  }
}
