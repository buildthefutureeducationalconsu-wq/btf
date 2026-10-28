import { randomBytes } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service.js";
import { ADMIN_SESSION_TTL_MS, hashSessionToken } from "./auth.utils.js";

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(email: string, password: string) {
    const user = await this.prisma.userProfile.findUnique({ where: { email } });
    const validPassword = user?.passwordHash
      ? await argon2.verify(user.passwordHash, password).catch(() => false)
      : false;

    if (!user || !user.isActive || !validPassword) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);
    await this.prisma.adminSession.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt,
      },
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        permissions: user.permissions,
      },
    };
  }

  async logout(token: string | null): Promise<void> {
    if (!token) return;
    await this.prisma.adminSession.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  }

  async identityForToken(token: string) {
    const session = await this.prisma.adminSession.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      include: {
        user: {
          select: { id: true, email: true, displayName: true, role: true, isActive: true, permissions: true },
        },
      },
    });

    if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
      return null;
    }

    return {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      role: session.user.role,
      permissions: session.user.permissions,
    };
  }
}
