import { Body, Controller, Get, Post, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { AdminSessionGuard } from "../auth/admin-session.guard.js";
import { AdminOnlyGuard } from "../auth/admin-only.guard.js";
import { SetGoogleCalendarDto } from "./connect-admin.dto.js";
import { GoogleCalendarService } from "./google-calendar.service.js";

@Controller("connect")
export class GoogleCalendarController {
  constructor(private readonly googleCalendar: GoogleCalendarService) {}

  @Get("google-calendar/callback")
  async callback(@Query("code") code: string, @Query("state") state: string, @Query("error") oauthError: string, @Res() response: Response) {
    const webOrigin = (process.env.WEB_ORIGIN ?? "http://localhost:5173").split(",")[0].trim().replace(/\/$/, "");
    if (oauthError) return response.redirect(`${webOrigin}/admin/connect/events?calendar=error&reason=${encodeURIComponent(oauthError.slice(0, 100))}`);
    try {
      await this.googleCalendar.completeOAuth(code, state);
      return response.redirect(`${webOrigin}/admin/connect/events?calendar=connected`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Google Calendar connection failed.";
      return response.redirect(`${webOrigin}/admin/connect/events?calendar=error&reason=${encodeURIComponent(message.slice(0, 180))}`);
    }
  }

  @Get("admin/google-calendar")
  @UseGuards(AdminSessionGuard, AdminOnlyGuard)
  status() {
    return this.googleCalendar.getStatus();
  }

  @Get("admin/google-calendar/authorize")
  @UseGuards(AdminSessionGuard, AdminOnlyGuard)
  async authorize() {
    return { authorizationUrl: await this.googleCalendar.authorizationUrl() };
  }

  @Post("admin/google-calendar/calendar")
  @UseGuards(AdminSessionGuard, AdminOnlyGuard)
  setCalendarId(@Body() dto: SetGoogleCalendarDto) {
    return this.googleCalendar.setCalendarId(dto.calendarId);
  }

  @Post("admin/google-calendar/sync")
  @UseGuards(AdminSessionGuard, AdminOnlyGuard)
  syncAllEvents() {
    return this.googleCalendar.syncAllEvents();
  }

  @Post("admin/google-calendar/disconnect")
  @UseGuards(AdminSessionGuard, AdminOnlyGuard)
  disconnect() {
    return this.googleCalendar.disconnect();
  }
}
