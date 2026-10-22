import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

export class CreateChannelDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  topic?: string;
}

export class CreateDirectMessageDto {
  @IsUUID()
  recipientId!: string;
}

export class SendChatMessageDto {
  @IsString()
  @IsNotEmpty()
  content!: string;

  @IsOptional()
  @IsUUID()
  linkedTaskId?: string;

  @IsOptional()
  @IsUUID()
  linkedCaseId?: string;
}

export class ToggleReactionDto {
  @IsString()
  @IsNotEmpty()
  emoji!: string;
}
