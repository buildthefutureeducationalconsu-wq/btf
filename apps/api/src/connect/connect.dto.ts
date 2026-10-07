import { Transform } from "class-transformer";
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { InteractionType, LeadInterest } from "../generated/prisma/client.js";

export class CreateLeadDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Matches(/^\+?[0-9().\s-]{7,30}$/)
  phone?: string;

  @IsEnum(LeadInterest)
  interest!: LeadInterest;

  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @MaxLength(1000)
  message?: string;

  @IsBoolean()
  @Equals(true)
  consent!: boolean;
}

export class TrackInteractionDto {
  @IsEnum(InteractionType)
  type!: InteractionType;
}
