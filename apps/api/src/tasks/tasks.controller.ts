import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { CreateTaskDto, UpdateTaskStatusDto } from "./tasks.dto.js";
import { TasksService } from "./tasks.service.js";

@Controller("tasks")
@UseGuards(AdminSessionGuard)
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

  @Post()
  createTask(@Req() request: AdminRequest, @Body() dto: CreateTaskDto) {
    return this.tasksService.createTask(request.adminIdentity!, dto);
  }

  @Patch(":id/status")
  updateStatus(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateTaskStatusDto) {
    return this.tasksService.updateStatus(request.adminIdentity!, id, dto);
  }
}
