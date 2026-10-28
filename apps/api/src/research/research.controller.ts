import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { CreateResearchEntryDto, ImportResearchDto, UpdateResearchEntryDto } from "./research.dto.js";
import { ResearchService } from "./research.service.js";

@Controller("research")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("RESEARCH")
export class ResearchController {
  constructor(private readonly researchService: ResearchService) {}

  @Get()
  list(@Query("q") query?: string, @Query("service") service?: string, @Query("country") country?: string, @Query("status") status?: string, @Query("page") page?: string, @Query("pageSize") pageSize?: string) {
    return this.researchService.list({ query, service, country, status, page: Number(page) || 1, pageSize: Number(pageSize) || 25 });
  }

  @Get("options")
  options() { return this.researchService.options(); }

  @Post()
  create(@Req() request: AdminRequest, @Body() dto: CreateResearchEntryDto) {
    return this.researchService.create(request.adminIdentity!, dto);
  }

  @Post("import")
  import(@Req() request: AdminRequest, @Body() dto: ImportResearchDto) {
    return this.researchService.import(request.adminIdentity!, dto.entries);
  }

  @Patch(":id")
  update(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateResearchEntryDto) {
    return this.researchService.update(id, dto);
  }
}
