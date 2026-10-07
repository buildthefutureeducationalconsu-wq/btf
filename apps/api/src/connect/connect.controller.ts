import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { InteractionType } from "../generated/prisma/client.js";
import { CreateLeadDto, TrackInteractionDto } from "./connect.dto.js";
import { ConnectService } from "./connect.service.js";

@Controller("connect/links")
@UseGuards(ThrottlerGuard)
export class ConnectController {
  constructor(private readonly connectService: ConnectService) {}

  @Get(":token")
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  resolve(@Param("token") token: string) {
    return this.connectService.resolveLink(token);
  }

  @Post(":token/interactions")
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async track(@Param("token") token: string, @Body() dto: TrackInteractionDto): Promise<void> {
    await this.connectService.trackInteraction(token, dto.type as InteractionType);
  }

  @Post(":token/leads")
  @HttpCode(201)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  createLead(@Param("token") token: string, @Body() dto: CreateLeadDto) {
    return this.connectService.createLead(token, dto);
  }
}
