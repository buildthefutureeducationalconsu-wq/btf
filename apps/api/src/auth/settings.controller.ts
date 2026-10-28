import { Body, Controller, Get, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { AdminOnlyGuard } from "./admin-only.guard.js";
import { AdminSessionGuard } from "./admin-session.guard.js";
import type { AdminRequest } from "./auth.types.js";
import { ChangePasswordDto, UpdatePreferencesDto, UpdateProfileDto, UpdateWorkspaceSettingsDto } from "./settings.dto.js";
import { SettingsService } from "./settings.service.js";

@Controller("auth/settings")
@UseGuards(AdminSessionGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  getSettings(@Req() request: AdminRequest) {
    return this.settingsService.getSettings(request.adminIdentity!);
  }

  @Patch("profile")
  updateProfile(@Req() request: AdminRequest, @Body() dto: UpdateProfileDto) {
    return this.settingsService.updateProfile(request.adminIdentity!, dto);
  }

  @Post("change-password")
  changePassword(@Req() request: AdminRequest, @Body() dto: ChangePasswordDto) {
    return this.settingsService.changePassword(request.adminIdentity!, dto);
  }

  @Patch("preferences")
  updatePreferences(@Req() request: AdminRequest, @Body() dto: UpdatePreferencesDto) {
    return this.settingsService.updatePreferences(request.adminIdentity!, dto);
  }

  @Patch("workspace")
  @UseGuards(AdminOnlyGuard)
  updateWorkspaceSettings(@Req() request: AdminRequest, @Body() dto: UpdateWorkspaceSettingsDto) {
    return this.settingsService.updateWorkspaceSettings(request.adminIdentity!, dto);
  }
}
