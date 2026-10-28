import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { CreateProjectDto, UpdateProjectDto } from "./projects.dto.js";
import { ProjectsService } from "./projects.service.js";

@Controller("projects")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("PROJECTS")
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  listProjects() {
    return this.projectsService.listProjects();
  }

  @Get("options")
  projectOptions() {
    return this.projectsService.projectOptions();
  }

  @Get(":id")
  getProject(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.projectsService.getProject(id);
  }

  @Post()
  createProject(@Req() request: AdminRequest, @Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(request.adminIdentity!, dto);
  }

  @Patch(":id")
  updateProject(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.updateProject(id, dto);
  }
}
