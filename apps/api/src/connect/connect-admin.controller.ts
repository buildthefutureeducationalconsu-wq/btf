import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { WorkspacePermissionGuard } from "../auth/workspace-permission.guard.js";
import { WorkspaceModuleAccess } from "../auth/workspace-permissions.js";
import {
  CreateCardDto,
  CreateConnectEventDto,
  CreateStaffProfileDto,
  ListLeadsQueryDto,
  UpdateCardStatusDto,
  UpdateConnectEventDto,
  UpdateLeadStatusDto,
  UpdateStaffProfileDto,
} from "./connect-admin.dto.js";
import { ConnectAdminService } from "./connect-admin.service.js";

@Controller("connect/admin")
@UseGuards(AdminSessionGuard, WorkspacePermissionGuard)
@WorkspaceModuleAccess("CONNECT")
export class ConnectAdminController {
  constructor(private readonly connectAdminService: ConnectAdminService) {}

  @Get("staff")
  listStaff() {
    return this.connectAdminService.listStaff();
  }

  @Get("analytics")
  @Header("Cache-Control", "no-store")
  getAnalytics() {
    return this.connectAdminService.getAnalytics();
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

  @Get("events")
  listEvents() {
    return this.connectAdminService.listEvents();
  }

  @Get("events/:id")
  getEvent(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.connectAdminService.getEvent(id);
  }

  @Post("events")
  createEvent(@Body() dto: CreateConnectEventDto) {
    return this.connectAdminService.createEvent(dto);
  }

  @Patch("events/:id")
  updateEvent(@Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdateConnectEventDto) {
    return this.connectAdminService.updateEvent(id, dto);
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
