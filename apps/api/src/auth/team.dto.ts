import { Transform } from "class-transformer";
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { PERMISSION_OPTIONS } from "./workspace-permissions.js";

const validPermissions = PERMISSION_OPTIONS.flatMap(({ module }) => module === "HOME" ? [`${module}_VIEW`] : [`${module}_VIEW`, `${module}_MANAGE`]);

export class CreateTeamMemberDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  displayName!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(200)
  password!: string;
}

export class UpdateTeamMemberDto {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(validPermissions.length)
  @ArrayUnique()
  @IsIn(validPermissions, { each: true })
  permissions?: string[];
}
