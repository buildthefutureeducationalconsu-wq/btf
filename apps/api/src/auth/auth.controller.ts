import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AdminSessionGuard } from "./admin-session.guard.js";
import { LoginDto } from "./auth.dto.js";
import type { AdminRequest } from "./auth.types.js";
import {
  ADMIN_SESSION_COOKIE,
  assertTrustedOrigin,
  readSessionCookie,
  sessionCookieOptions,
} from "./auth.utils.js";
import { AuthService } from "./auth.service.js";

@Controller("auth")
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Req() request: Request,
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    assertTrustedOrigin(request);
    const result = await this.authService.login(dto.email, dto.password);
    response.cookie(ADMIN_SESSION_COOKIE, result.token, sessionCookieOptions());
    return { user: result.user };
  }

  @Get("me")
  @UseGuards(AdminSessionGuard)
  me(@Req() request: AdminRequest) {
    return { user: request.adminIdentity };
  }

  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    assertTrustedOrigin(request);
    await this.authService.logout(readSessionCookie(request));
    response.clearCookie(ADMIN_SESSION_COOKIE, sessionCookieOptions());
  }
}
