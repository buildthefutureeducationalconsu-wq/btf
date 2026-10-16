import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import * as argon2 from "argon2";
import { UserRole } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateTeamMemberDto, UpdateTeamMemberDto } from "./team.dto.js";

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  listMembers() {
    return this.prisma.userProfile.findMany({
      where: { role: UserRole.STAFF },
      orderBy: [{ isActive: "desc" }, { displayName: "asc" }],
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }

  async createMember(dto: CreateTeamMemberDto) {
    const existing = await this.prisma.userProfile.findUnique({ where: { email: dto.email }, select: { id: true } });
    if (existing) throw new ConflictException("An account with this email already exists.");

    const passwordHash = await argon2.hash(dto.password);
    return this.prisma.userProfile.create({
      data: { email: dto.email, displayName: dto.displayName, passwordHash, role: UserRole.STAFF },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }

  async updateMember(id: string, dto: UpdateTeamMemberDto) {
    const member = await this.prisma.userProfile.findFirst({ where: { id, role: UserRole.STAFF }, select: { id: true } });
    if (!member) throw new NotFoundException("Team member not found.");
    return this.prisma.userProfile.update({
      where: { id },
      data: { ...(dto.isActive !== undefined && { isActive: dto.isActive }) },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }
}
