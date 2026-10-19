import { Transform } from "class-transformer";
import { IsDateString, IsEmail, IsEnum, IsNumber, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, MinLength } from "class-validator";
import { CaseProgramStatus, CrmServiceType, StudentCaseStage } from "../generated/prisma/client.js";

export class CreateStudentCaseDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(160)
  fullName!: string;

  @IsOptional() @IsEmail() @MaxLength(320)
  email?: string;

  @IsOptional() @IsString() @MaxLength(40)
  phone?: string;

  @IsEnum(CrmServiceType)
  serviceType!: CrmServiceType;

  @IsOptional() @IsEnum(StudentCaseStage)
  stage?: StudentCaseStage;

  @IsOptional() @IsString() @Length(2, 2)
  destinationCountry?: string;

  @IsOptional() @IsString() @MaxLength(160)
  subjectArea?: string;

  @IsOptional() @IsString() @MaxLength(100)
  studyLevel?: string;

  @IsOptional() @IsString() @MaxLength(120)
  targetIntake?: string;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999)
  budgetAmount?: number | null;

  @IsOptional() @IsString() @Length(3, 3)
  budgetCurrency?: string;

  @IsOptional() @IsString() @MaxLength(8000)
  notes?: string;

  @IsOptional() @IsUUID("4")
  ownerId?: string | null;
}

export class UpdateStudentCaseDto extends CreateStudentCaseDto {}

export class AddCaseProgramDto {
  @IsUUID("4")
  researchEntryId!: string;

  @IsOptional() @IsDateString()
  applicationDeadline?: string | null;

  @IsOptional() @IsString() @MaxLength(4000)
  notes?: string;
}

export class UpdateCaseProgramDto {
  @IsOptional() @IsEnum(CaseProgramStatus)
  status?: CaseProgramStatus;

  @IsOptional() @IsDateString()
  applicationDeadline?: string | null;

  @IsOptional() @IsDateString()
  submittedAt?: string | null;

  @IsOptional() @IsString() @MaxLength(4000)
  notes?: string;
}
