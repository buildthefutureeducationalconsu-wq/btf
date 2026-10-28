import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import type { AdminRequest } from "../auth/auth.types.js";
import { ChatService } from "./chat.service.js";
import { CreateChannelDto, CreateDirectMessageDto, SendChatMessageDto, ToggleReactionDto } from "./chat.dto.js";

@Controller("chat")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("CHAT")
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get("channels")
  listChannels(@Req() request: AdminRequest) {
    return this.chatService.listChannels(request.adminIdentity!);
  }

  @Post("channels")
  createChannel(@Req() request: AdminRequest, @Body() dto: CreateChannelDto) {
    return this.chatService.createChannel(request.adminIdentity!, dto);
  }

  @Post("direct-messages")
  getOrCreateDirectMessage(@Req() request: AdminRequest, @Body() dto: CreateDirectMessageDto) {
    return this.chatService.getOrCreateDirectMessage(request.adminIdentity!, dto);
  }

  @Get("channels/:id/messages")
  listMessages(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.chatService.listMessages(request.adminIdentity!, id);
  }

  @Post("channels/:id/messages")
  sendMessage(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: SendChatMessageDto
  ) {
    return this.chatService.sendMessage(request.adminIdentity!, id, dto);
  }

  @Post("channels/:id/read")
  markChannelRead(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.chatService.markChannelRead(request.adminIdentity!, id);
  }

  @Post("messages/:id/reactions")
  toggleReaction(
    @Req() request: AdminRequest,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: ToggleReactionDto
  ) {
    return this.chatService.toggleReaction(request.adminIdentity!, id, dto.emoji);
  }

  @Post("messages/:id/pin")
  togglePin(@Req() request: AdminRequest, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.chatService.togglePin(request.adminIdentity!, id);
  }

  @Get("users")
  listUsers(@Req() request: AdminRequest) {
    return this.chatService.listWorkspaceUsers(request.adminIdentity!);
  }
}
