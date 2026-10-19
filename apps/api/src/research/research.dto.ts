import { Transform } from "class-transformer";
import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, MinLength, ValidateNested } from "class-validator";
import { CrmServiceType, ResearchFundingType, ResearchStatus } from "../generated/prisma/client.js";

export class ResearchFundingOptionDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(200)
  name!: string;

  @IsEnum(ResearchFundingType)
  type!: ResearchFundingType;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  amount?: number | null;

  @IsOptional() @IsString() @Length(3, 3)
  currency?: string;

  @IsOptional() @IsString() @MaxLength(4000)
  eligibility?: string;

  @IsOptional() @IsDateString()
  deadline?: string | null;

  @IsOptional() @IsString() @MaxLength(1000)
  sourceUrl?: string;
}

export class CreateResearchEntryDto {
  @IsEnum(CrmServiceType)
  serviceType!: CrmServiceType;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(240)
  title!: string;

  @IsOptional() @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString() @MaxLength(200)
  institutionName?: string;

  @IsOptional() @IsString() @Length(2, 2)
  countryCode?: string;

  @IsOptional() @IsString() @MaxLength(160)
  subjectArea?: string;

  @IsOptional() @IsString() @MaxLength(100)
  degreeLevel?: string;

  @IsOptional() @IsString() @MaxLength(120)
  intake?: string;

  @IsOptional() @IsString() @MaxLength(120)
  programDuration?: string;

  @IsOptional() @IsString() @MaxLength(500)
  studyOptions?: string;

  @IsOptional() @IsString() @MaxLength(500)
  programDelivery?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  tuitionAmount?: number | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  tuitionMinAmount?: number | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  tuitionMaxAmount?: number | null;

  @IsOptional() @IsString() @Length(3, 3)
  tuitionCurrency?: string;

  @IsOptional() @IsString() @MaxLength(100)
  tuitionBasis?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  tuitionNotes?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  applicationFeeAmount?: number | null;

  @IsOptional() @IsString() @Length(3, 3)
  applicationFeeCurrency?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  applicationFeeNotes?: string;

  @IsOptional() @IsString() @MaxLength(1000)
  applicationDeadlines?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  otherFees?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  admissionRequirements?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  scholarshipAvailable?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  fundingNotes?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  notes?: string;

  @IsOptional() @IsString() @MaxLength(1000)
  sourceUrl?: string;

  @IsOptional() @IsEnum(ResearchStatus)
  status?: ResearchStatus;

  @IsOptional() @IsDateString()
  verifiedAt?: string | null;

  @IsOptional() @IsUUID("4")
  ownerId?: string | null;

  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ResearchFundingOptionDto)
  fundingOptions?: ResearchFundingOptionDto[];
}

export class UpdateResearchEntryDto extends CreateResearchEntryDto {}

export class ResearchImportItemDto {
  @IsInt() @Min(1)
  sourceRow!: number;

  @ValidateNested() @Type(() => CreateResearchEntryDto)
  entry!: CreateResearchEntryDto;
}

export class ImportResearchDto {
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => ResearchImportItemDto)
  entries!: ResearchImportItemDto[];
}
