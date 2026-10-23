import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import * as argon2 from "argon2";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "./auth.types.js";
import { ChangePasswordDto, UpdatePreferencesDto, UpdateProfileDto, UpdateWorkspaceSettingsDto } from "./settings.dto.js";
import { UserRole, Prisma } from "../generated/prisma/client.js";

const DEFAULT_WORKSPACE_SETTINGS = {
  organizationName: "Build the Future Educational Consult",
  tagline: "Empowering Global Educational Opportunities",
  headquarters: "Accra, Ghana",
  countryCode: "GH",
  website: "https://www.btfeducationalconsult.com",
  supportPhone: "+233 24 659 6371",
  supportEmail: "buildthefutureeducationalconsu@gmail.com",
  primaryCurrency: "USD",
  operatingCurrency: "GHS",
  alternativeCurrencies: ["GBP", "EUR", "CAD"],
  scrumTime: "09:00",
  workingHoursStart: "08:30",
  workingHoursEnd: "17:30",
  workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
};

const DEFAULT_USER_PREFERENCES = {
  deadlineThresholdHours: 24,
  alertOnOverdue: true,
  alertOnMilestones: true,
  alertOnTaskActivity: true,
  emailDigestEnabled: true,
  emailOnAssignment: true,
};

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(identity: AdminIdentity) {
    const [user, workspaceSetting] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { id: identity.id },
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          avatarColor: true,
          preferences: true,
          createdAt: true,
        },
      }),
      this.prisma.workspaceSetting.findUnique({
        where: { key: "workspace_info" },
      }),
    ]);

    if (!user) {
      throw new NotFoundException("User profile not found.");
    }

    const savedPreferences =
      user.preferences && typeof user.preferences === "object"
        ? (user.preferences as Record<string, unknown>)
        : {};

    const preferences = {
      ...DEFAULT_USER_PREFERENCES,
      ...savedPreferences,
    };

    const savedWorkspace =
      workspaceSetting?.value && typeof workspaceSetting.value === "object"
        ? (workspaceSetting.value as Record<string, unknown>)
        : {};

    const workspace = {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...savedWorkspace,
    };

    return {
      profile: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        avatarColor: user.avatarColor || "#6722a2",
        createdAt: user.createdAt,
      },
      preferences,
      workspace,
    };
  }

  async updateProfile(identity: AdminIdentity, dto: UpdateProfileDto) {
    const data: Prisma.UserProfileUpdateInput = {};
    if (dto.displayName !== undefined) {
      data.displayName = dto.displayName;
    }
    if (dto.avatarColor !== undefined) {
      data.avatarColor = dto.avatarColor;
    }

    const updated = await this.prisma.userProfile.update({
      where: { id: identity.id },
      data,
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        avatarColor: true,
        createdAt: true,
      },
    });

    return updated;
  }

  async changePassword(identity: AdminIdentity, dto: ChangePasswordDto) {
    const user = await this.prisma.userProfile.findUnique({
      where: { id: identity.id },
      select: { id: true, passwordHash: true },
    });

    if (!user || !user.passwordHash) {
      throw new BadRequestException("Cannot update password for this account.");
    }

    const valid = await argon2.verify(user.passwordHash, dto.currentPassword).catch(() => false);
    if (!valid) {
      throw new BadRequestException("The current password you entered is incorrect.");
    }

    const newHash = await argon2.hash(dto.newPassword);
    await this.prisma.userProfile.update({
      where: { id: identity.id },
      data: { passwordHash: newHash },
    });

    return { ok: true, message: "Password updated successfully." };
  }

  async updatePreferences(identity: AdminIdentity, dto: UpdatePreferencesDto) {
    const user = await this.prisma.userProfile.findUnique({
      where: { id: identity.id },
      select: { preferences: true },
    });

    const current =
      user?.preferences && typeof user.preferences === "object"
        ? (user.preferences as Record<string, unknown>)
        : {};

    const merged = {
      ...current,
      ...dto,
    };

    await this.prisma.userProfile.update({
      where: { id: identity.id },
      data: { preferences: merged as unknown as Prisma.InputJsonValue },
    });

    return {
      ...DEFAULT_USER_PREFERENCES,
      ...merged,
    };
  }

  async updateWorkspaceSettings(identity: AdminIdentity, dto: UpdateWorkspaceSettingsDto) {
    if (identity.role !== UserRole.ADMIN) {
      throw new ForbiddenException("Only workspace administrators can update organization settings.");
    }

    const existing = await this.prisma.workspaceSetting.findUnique({
      where: { key: "workspace_info" },
    });

    const current =
      existing?.value && typeof existing.value === "object"
        ? (existing.value as Record<string, unknown>)
        : {};

    const merged = {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...current,
      ...dto,
    };

    const updated = await this.prisma.workspaceSetting.upsert({
      where: { key: "workspace_info" },
      create: {
        key: "workspace_info",
        value: merged as unknown as Prisma.InputJsonValue,
      },
      update: {
        value: merged as unknown as Prisma.InputJsonValue,
      },
    });

    return updated.value;
  }
}
