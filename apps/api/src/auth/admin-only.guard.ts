import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { AdminRequest } from "./auth.types.js";

@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (request.adminIdentity?.role !== "ADMIN") throw new ForbiddenException("Workspace admin access is required.");
    return true;
  }
}
