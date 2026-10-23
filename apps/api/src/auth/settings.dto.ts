import { Transform } from "class-transformer";
import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";

export class UpdateProfileDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  avatarColor?: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(200)
  newPassword!: string;
}

export class UpdatePreferencesDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(72)
  deadlineThresholdHours?: number;

  @IsOptional()
  @IsBoolean()
  alertOnOverdue?: boolean;

  @IsOptional()
  @IsBoolean()
  alertOnMilestones?: boolean;

  @IsOptional()
  @IsBoolean()
  alertOnTaskActivity?: boolean;

  @IsOptional()
  @IsBoolean()
  emailDigestEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  emailOnAssignment?: boolean;
}

export class UpdateWorkspaceSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  organizationName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  headquarters?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  supportPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(320)
  supportEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  primaryCurrency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  operatingCurrency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  scrumTime?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  workingHoursStart?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  workingHoursEnd?: string;
}
