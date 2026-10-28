import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import { AdminOnlyGuard } from "./admin-only.guard.js";
import { AdminSessionGuard } from "./admin-session.guard.js";
import { TeamService } from "./team.service.js";
import { CreateTeamMemberDto, UpdateTeamMemberDto } from "./team.dto.js";

@Controller("team")
@UseGuards(AdminSessionGuard, AdminOnlyGuard)
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get("members")
  listMembers() {
    return this.teamService.listMembers();
  }

  @Post("members")
  createMember(@Body() dto: CreateTeamMemberDto) {
    return this.teamService.createMember(dto);
  }

  @Patch("members/:id")
  updateMember(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateTeamMemberDto) {
    return this.teamService.updateMember(id, dto);
  }

  @Post("members/:id/reset-password")
  resetMemberPassword(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.teamService.resetMemberPassword(id);
  }
}
