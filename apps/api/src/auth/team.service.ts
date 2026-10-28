import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import * as argon2 from "argon2";
import { UserRole } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateTeamMemberDto, UpdateTeamMemberDto } from "./team.dto.js";
import { DEFAULT_STAFF_PERMISSIONS } from "./workspace-permissions.js";

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  listMembers() {
    return this.prisma.userProfile.findMany({
      where: { role: UserRole.STAFF },
      orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
      select: { id: true, email: true, displayName: true, role: true, permissions: true, isActive: true, createdAt: true },
    });
  }

  async createMember(dto: CreateTeamMemberDto) {
    const existing = await this.prisma.userProfile.findUnique({ where: { email: dto.email }, select: { id: true } });
    if (existing) throw new ConflictException("An account with this email already exists.");

    const passwordHash = await argon2.hash(dto.password);
    return this.prisma.userProfile.create({
      data: { email: dto.email, displayName: dto.displayName, passwordHash, role: UserRole.STAFF, permissions: DEFAULT_STAFF_PERMISSIONS },
      select: { id: true, email: true, displayName: true, role: true, permissions: true, isActive: true, createdAt: true },
    });
  }

  async updateMember(id: string, dto: UpdateTeamMemberDto) {
    const member = await this.prisma.userProfile.findFirst({ where: { id, role: UserRole.STAFF }, select: { id: true } });
    if (!member) throw new NotFoundException("Team member not found.");
    return this.prisma.userProfile.update({
      where: { id },
      data: {
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.permissions !== undefined && { permissions: dto.permissions }),
      },
      select: { id: true, email: true, displayName: true, role: true, permissions: true, isActive: true, createdAt: true },
    });
  }

  async resetMemberPassword(id: string) {
    const member = await this.prisma.userProfile.findFirst({ where: { id, role: UserRole.STAFF }, select: { id: true } });
    if (!member) throw new NotFoundException("Team member not found.");

    const temporaryPassword = randomBytes(18).toString("base64url");
    const passwordHash = await argon2.hash(temporaryPassword, { type: argon2.argon2id });
    await this.prisma.$transaction([
      this.prisma.userProfile.update({ where: { id }, data: { passwordHash } }),
      this.prisma.adminSession.deleteMany({ where: { userId: id } }),
    ]);

    return { temporaryPassword };
  }
}
