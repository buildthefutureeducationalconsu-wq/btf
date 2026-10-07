import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import {
  CreateCardDto,
  CreateStaffProfileDto,
  UpdateCardStatusDto,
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
