import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AdminRequest } from "./auth.types.js";
import { WORKSPACE_MODULE_KEY, type WorkspaceModule } from "./workspace-permissions.js";

@Injectable()
export class WorkspacePermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const module = this.reflector.getAllAndOverride<WorkspaceModule>(WORKSPACE_MODULE_KEY, [context.getHandler(), context.getClass()]);
    if (!module) return true;

    const request = context.switchToHttp().getRequest<AdminRequest>();
    const user = request.adminIdentity;
    if (!user) throw new ForbiddenException("Workspace access is required.");
    if (user.role === "ADMIN") return true;

    const required = `${module}_${["GET", "HEAD", "OPTIONS"].includes(request.method) ? "VIEW" : "MANAGE"}`;
    const allowed = user.permissions.includes(required) || (required.endsWith("_VIEW") && user.permissions.includes(`${module}_MANAGE`));
    if (!allowed) throw new ForbiddenException(`You do not have permission to access ${module.toLowerCase()}.`);
    return true;
  }
}
