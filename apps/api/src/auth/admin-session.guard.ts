import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service.js";
import { assertTrustedOrigin, readSessionCookie } from "./auth.utils.js";
import type { AdminRequest } from "./auth.types.js";

@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      assertTrustedOrigin(request);
    }

    const token = readSessionCookie(request);
    const identity = token ? await this.authService.identityForToken(token) : null;
    if (!identity) throw new UnauthorizedException("Sign in to continue.");

    request.adminIdentity = identity;
    return true;
  }
}
