import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { AddCaseProgramDto, CreateStudentCaseDto, UpdateCaseProgramDto, UpdateStudentCaseDto } from "./cases.dto.js";
import { CreateTaskDto } from "../tasks/tasks.dto.js";
import { CasesService } from "./cases.service.js";

@Controller("cases")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("CASES")
export class CasesController {
  constructor(private readonly casesService: CasesService) {}

  @Get()
  list(@Query("q") query?: string, @Query("service") service?: string, @Query("stage") stage?: string) {
    return this.casesService.list({ query, service, stage });
  }

  @Get("options")
  options() { return this.casesService.options(); }

  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) { return this.casesService.get(id); }

  @Post(":id/tasks")
  createTask(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: CreateTaskDto) {
    return this.casesService.createTask(request.adminIdentity!, id, dto);
  }

  @Post()
  create(@Req() request: AdminRequest, @Body() dto: CreateStudentCaseDto) {
    return this.casesService.create(request.adminIdentity!, dto);
  }

  @Patch(":id")
  update(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateStudentCaseDto) {
    return this.casesService.update(id, dto);
  }

  @Get(":id/whatsapp-link")
  getWhatsAppLink(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.casesService.getWhatsAppLink(id);
  }

  @Post(":id/milestone-alert")
  sendMilestoneAlert(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.casesService.sendMilestoneAlert(id);
  }

  @Post(":id/programs")
  addProgram(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: AddCaseProgramDto) {
    return this.casesService.addProgram(id, dto);
  }

  @Patch(":id/programs/:programId")
  updateProgram(@Param("id", new ParseUUIDPipe()) id: string, @Param("programId", new ParseUUIDPipe()) programId: string, @Body() dto: UpdateCaseProgramDto) {
    return this.casesService.updateProgram(id, programId, dto);
  }

  @Delete(":id/programs/:programId")
  removeProgram(@Param("id", new ParseUUIDPipe()) id: string, @Param("programId", new ParseUUIDPipe()) programId: string) {
    return this.casesService.removeProgram(id, programId);
  }
}
