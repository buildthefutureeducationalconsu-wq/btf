import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import {
  CreateCardDto,
  CreateStaffProfileDto,
  ListLeadsQueryDto,
  UpdateCardStatusDto,
  UpdateLeadStatusDto,
  UpdateStaffProfileDto,
} from "./connect-admin.dto.js";
import { ConnectAdminService } from "./connect-admin.service.js";

@Controller("connect/admin")
@UseGuards(AdminSessionGuard)
export class ConnectAdminController {
  constructor(private readonly connectAdminService: ConnectAdminService) {}

  @Get("staff")
  listStaff() {
    return this.connectAdminService.listStaff();
  }

  @Get("leads")
  @Header("Cache-Control", "no-store")
  listLeads(@Query() query: ListLeadsQueryDto) {
    return this.connectAdminService.listLeads(query);
  }

  @Get("leads/:id")
  @Header("Cache-Control", "no-store")
  getLead(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.connectAdminService.getLead(id);
  }

  @Patch("leads/:id/status")
  updateLeadStatus(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateLeadStatusDto) {
    return this.connectAdminService.updateLeadStatus(id, dto);
  }

  @Post("staff")
  createStaff(@Body() dto: CreateStaffProfileDto) {
    return this.connectAdminService.createStaff(dto);
  }

  @Patch("staff/:id")
  updateStaff(@Param("id") id: string, @Body() dto: UpdateStaffProfileDto) {
    return this.connectAdminService.updateStaff(id, dto);
  }

  @Post("staff/:id/cards")
  createCard(@Param("id") id: string, @Body() dto: CreateCardDto) {
    return this.connectAdminService.createCard(id, dto);
  }

  @Patch("cards/:id/status")
  updateCardStatus(@Param("id") id: string, @Body() dto: UpdateCardStatusDto) {
    return this.connectAdminService.updateCardStatus(id, dto);
  }
}
