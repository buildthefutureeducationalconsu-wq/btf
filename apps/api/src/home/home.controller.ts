import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { HomeService } from "./home.service.js";

@Controller("home")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("HOME")
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @Get("summary")
  getHomeSummary(@Req() request: AdminRequest) {
    return this.homeService.getHomeSummary(request.adminIdentity!);
  }
}
