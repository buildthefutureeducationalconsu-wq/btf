import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { AdminSessionGuard } from "./admin-session.guard.js";
import { AdminOnlyGuard } from "./admin-only.guard.js";
import { WorkspacePermissionGuard } from "./workspace-permission.guard.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { TeamController } from "./team.controller.js";
import { TeamService } from "./team.service.js";
import { SettingsController } from "./settings.controller.js";
import { SettingsService } from "./settings.service.js";

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [AuthController, TeamController, SettingsController],
  providers: [AuthService, AdminSessionGuard, AdminOnlyGuard, WorkspacePermissionGuard, TeamService, SettingsService],
  exports: [AuthService, AdminSessionGuard, AdminOnlyGuard, WorkspacePermissionGuard, SettingsService],
})
export class AuthModule {}
