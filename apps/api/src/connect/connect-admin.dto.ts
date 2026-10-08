import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsArray,
  IsDateString,
  ArrayMaxSize,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  MaxLength,
  Max,
  Min,
  MinLength,
} from "class-validator";
import { CardStatus, ConnectEventStatus, LeadStatus } from "../generated/prisma/client.js";

function trimIfString(value: unknown): unknown {
  return typeof value === "string" ? value.trim() : value;
}

export class CreateStaffProfileDto {
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName!: string;

  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  jobTitle!: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(800)
  bio?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsUrl({ require_protocol: true })
  @MaxLength(1000)
  photoUrl?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(40)
  whatsapp?: string;
}

export class UpdateStaffProfileDto {
  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  jobTitle?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(800)
  bio?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsUrl({ require_protocol: true })
  @MaxLength(1000)
  photoUrl?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsEmail()
  @MaxLength(320)
  email?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(40)
  whatsapp?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateCardDto {
  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(100)
  serialNumber?: string;
}

export class UpdateCardStatusDto {
  @IsEnum(CardStatus)
  status!: CardStatus;
}

export class ListLeadsQueryDto {
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(160)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => Number(value ?? 1))
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Transform(({ value }) => Number(value ?? 25))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 25;
}

export class UpdateLeadStatusDto {
  @IsEnum(LeadStatus)
  status!: LeadStatus;
}

export class CreateConnectEventDto {
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(300)
  location?: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID("4", { each: true })
  staffProfileIds?: string[];
}

export class UpdateConnectEventDto {
  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(300)
  location?: string | null;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string | null;

  @IsOptional()
  @IsEnum(ConnectEventStatus)
  status?: ConnectEventStatus;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID("4", { each: true })
  staffProfileIds?: string[];
}

export class SetGoogleCalendarDto {
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MinLength(1)
  @MaxLength(320)
  calendarId!: string;
}
