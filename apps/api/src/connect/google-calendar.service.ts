import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { CalendarSyncStatus, ConnectEventStatus } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";

const connectionId = "primary";
const googleScope = "https://www.googleapis.com/auth/calendar.events";
const googleCalendarApi = "https://www.googleapis.com/calendar/v3";

type GoogleEvent = {
  id?: string;
  htmlLink?: string;
  status?: string;
};

@Injectable()
export class GoogleCalendarService {
  private cachedAccessToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async getStatus() {
    const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { id: connectionId } });
    return {
      connected: Boolean(connection?.refreshTokenEncrypted),
      calendarId: connection?.calendarId ?? process.env.GOOGLE_CALENDAR_ID ?? "primary",
      connectedAt: connection?.connectedAt ?? null,
      configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI && process.env.GOOGLE_TOKEN_ENCRYPTION_KEY),
    };
  }

  async authorizationUrl(): Promise<string> {
    this.assertConfiguration();
    const state = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { id: connectionId } });
    await this.prisma.googleCalendarConnection.upsert({
      where: { id: connectionId },
      create: {
        id: connectionId,
        calendarId: process.env.GOOGLE_CALENDAR_ID?.trim() || "primary",
        oauthStateHash: this.hashState(state),
        oauthStateExpiresAt: expiresAt,
      },
      update: { oauthStateHash: this.hashState(state), oauthStateExpiresAt: expiresAt },
    });

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
    url.searchParams.set("redirect_uri", process.env.GOOGLE_REDIRECT_URI!);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", googleScope);
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent select_account");
    url.searchParams.set("state", state);
    return url.toString();
  }

  async completeOAuth(code: string, state: string): Promise<void> {
    this.assertConfiguration();
    if (!code || !state || state.length > 256) throw new BadRequestException("Google authorization response is invalid.");
    const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { id: connectionId } });
    const receivedHash = Buffer.from(this.hashState(state), "hex");
    const expectedHash = connection?.oauthStateHash ? Buffer.from(connection.oauthStateHash, "hex") : Buffer.alloc(0);
    const validState = expectedHash.length === receivedHash.length && timingSafeEqual(expectedHash, receivedHash);
    if (!connection?.oauthStateExpiresAt || connection.oauthStateExpiresAt <= new Date() || !validState) {
      throw new BadRequestException("Google authorization expired. Please connect again.");
    }

    await this.prisma.googleCalendarConnection.update({ where: { id: connectionId }, data: { oauthStateHash: null, oauthStateExpiresAt: null } });
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!response?.ok) throw new ServiceUnavailableException("Google Calendar authorization could not be completed.");
    const tokens = (await response.json()) as { access_token?: string; expires_in?: number; refresh_token?: string };
    if (!tokens.access_token || !tokens.refresh_token) {
      throw new BadRequestException("Google did not return offline access. Reconnect and approve the requested access.");
    }

    await this.prisma.googleCalendarConnection.update({
      where: { id: connectionId },
      data: {
        refreshTokenEncrypted: this.encrypt(tokens.refresh_token),
        connectedAt: new Date(),
        calendarId: connection.calendarId || process.env.GOOGLE_CALENDAR_ID?.trim() || "primary",
      },
    });
    this.cachedAccessToken = { value: tokens.access_token, expiresAt: Date.now() + Math.max(60, tokens.expires_in ?? 3600) * 1000 };
  }

  async setCalendarId(calendarId: string) {
    const normalized = calendarId.trim();
    if (!normalized || normalized.length > 320 || /[\r\n]/.test(normalized)) {
      throw new BadRequestException("Enter a valid Google Calendar ID.");
    }
    await this.prisma.googleCalendarConnection.upsert({
      where: { id: connectionId },
      create: { id: connectionId, calendarId: normalized },
      update: { calendarId: normalized },
    });
    return this.getStatus();
  }

  async disconnect(): Promise<void> {
    const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { id: connectionId } });
    if (connection?.refreshTokenEncrypted) {
      const refreshToken = this.decrypt(connection.refreshTokenEncrypted);
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }),
        signal: AbortSignal.timeout(10_000),
      }).catch(() => undefined);
    }
    this.cachedAccessToken = null;
    await this.prisma.googleCalendarConnection.upsert({
      where: { id: connectionId },
      create: { id: connectionId },
      update: { refreshTokenEncrypted: null, connectedAt: null, oauthStateHash: null, oauthStateExpiresAt: null },
    });
    await this.prisma.connectEvent.updateMany({ data: { calendarSyncStatus: CalendarSyncStatus.NOT_CONNECTED, calendarSyncError: null } });
  }

  async syncEvent(eventId: string) {
    const event = await this.prisma.connectEvent.findUnique({
      where: { id: eventId },
      include: {
        staff: {
          include: {
            staffProfile: {
              select: { fullName: true, email: true },
            },
          },
        },
      },
    });
    if (!event) return;
    const connection = await this.prisma.googleCalendarConnection.findUnique({ where: { id: connectionId } });
    if (!connection?.refreshTokenEncrypted) {
      await this.prisma.connectEvent.update({ where: { id: eventId }, data: { calendarSyncStatus: CalendarSyncStatus.NOT_CONNECTED, calendarSyncError: null } });
      return;
    }
    if (event.status === ConnectEventStatus.CANCELLED && !event.googleEventId) {
      await this.prisma.connectEvent.update({
        where: { id: eventId },
        data: { googleCalendarId: connection.calendarId, calendarSyncStatus: CalendarSyncStatus.SYNCED, calendarSyncError: null, calendarSyncedAt: new Date() },
      });
      return;
    }

    try {
      const accessToken = await this.accessToken(connection.refreshTokenEncrypted);
      const calendarId = connection.calendarId;
      const stableEventId = `btf${event.id.replaceAll("-", "")}`;
      const googlePayload = this.toGoogleEvent(event);
      let googleEvent: GoogleEvent;

      if (event.googleEventId && event.googleCalendarId === calendarId) {
        googleEvent = await this.googleRequest<GoogleEvent>(accessToken, calendarId, event.googleEventId, "PATCH", googlePayload);
      } else {
        try {
          googleEvent = await this.googleRequest<GoogleEvent>(accessToken, calendarId, stableEventId, "POST", googlePayload);
        } catch (error) {
          if (!(error instanceof GoogleApiError) || error.status !== 409) throw error;
          googleEvent = await this.googleRequest<GoogleEvent>(accessToken, calendarId, stableEventId, "PATCH", googlePayload);
        }
        if (event.googleEventId && event.googleCalendarId && event.googleCalendarId !== calendarId) {
          await this.googleRequest(accessToken, event.googleCalendarId, event.googleEventId, "DELETE").catch(() => undefined);
        }
      }

      await this.prisma.connectEvent.update({
        where: { id: eventId },
        data: {
          googleEventId: googleEvent.id ?? event.googleEventId ?? stableEventId,
          googleCalendarId: calendarId,
          calendarSyncStatus: CalendarSyncStatus.SYNCED,
          calendarSyncError: null,
          calendarSyncedAt: new Date(),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Google Calendar sync failed.";
      await this.prisma.connectEvent.update({
        where: { id: eventId },
        data: { calendarSyncStatus: CalendarSyncStatus.ERROR, calendarSyncError: message.slice(0, 500) },
      });
    }
  }

  async syncAllEvents() {
    const events = await this.prisma.connectEvent.findMany({ select: { id: true } });
    for (const event of events) await this.syncEvent(event.id);
    const [synced, errors] = await Promise.all([
      this.prisma.connectEvent.count({ where: { calendarSyncStatus: CalendarSyncStatus.SYNCED } }),
      this.prisma.connectEvent.count({ where: { calendarSyncStatus: CalendarSyncStatus.ERROR } }),
    ]);
    return { total: events.length, synced, errors };
  }

  private toGoogleEvent(event: {
    id: string;
    name: string;
    description: string | null;
    location: string | null;
    startsAt: Date;
    endsAt: Date | null;
    status: ConnectEventStatus;
    staff?: Array<{ staffProfile: { fullName: string; email: string | null } }>;
  }) {
    const end = event.endsAt ?? new Date(event.startsAt.getTime() + 60 * 60_000);
    const attendees = (event.staff ?? [])
      .map((s) => s.staffProfile.email?.trim())
      .filter((email): email is string => Boolean(email && email.includes("@")))
      .map((email) => ({ email }));

    return {
      id: `btf${event.id.replaceAll("-", "")}`,
      summary: event.name,
      ...(event.description ? { description: event.description } : {}),
      ...(event.location ? { location: event.location } : {}),
      start: { dateTime: event.startsAt.toISOString() },
      end: { dateTime: end.toISOString() },
      status: event.status === ConnectEventStatus.CANCELLED ? "cancelled" : "confirmed",
      extendedProperties: { private: { btfConnectEventId: event.id } },
      ...(attendees.length > 0 ? { attendees } : {}),
      reminders: {
        useDefault: true,
      },
    };
  }

  private async accessToken(encryptedRefreshToken: string): Promise<string> {
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAt > Date.now() + 30_000) return this.cachedAccessToken.value;
    const refreshToken = this.decrypt(encryptedRefreshToken);
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!response?.ok) throw new Error("Could not refresh the Google Calendar connection. Reconnect the calendar.");
    const tokens = (await response.json()) as { access_token?: string; expires_in?: number };
    if (!tokens.access_token) throw new Error("Google did not return an access token.");
    this.cachedAccessToken = { value: tokens.access_token, expiresAt: Date.now() + Math.max(60, tokens.expires_in ?? 3600) * 1000 };
    return tokens.access_token;
  }

  private async googleRequest<T = unknown>(accessToken: string, calendarId: string, eventId: string, method: string, body?: object): Promise<T> {
    const base = `${googleCalendarApi}/calendars/${encodeURIComponent(calendarId)}/events`;
    const url = method === "POST" ? base : `${base}/${encodeURIComponent(eventId)}`;
    const response = await fetch(`${url}${method === "DELETE" || method === "PATCH" || method === "POST" ? "?sendUpdates=all" : ""}`, {
      method,
      headers: { Authorization: `Bearer ${accessToken}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!response) throw new Error("Could not reach Google Calendar.");
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new GoogleApiError(response.status, payload?.error?.message ?? `Google Calendar returned ${response.status}.`);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  private assertConfiguration(): void {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_REDIRECT_URI || !process.env.GOOGLE_TOKEN_ENCRYPTION_KEY) {
      throw new ServiceUnavailableException("Google Calendar is not configured. Set the Google OAuth credentials and token encryption key in the API environment.");
    }
  }

  private hashState(state: string): string {
    return createHash("sha256").update(state).digest("hex");
  }

  private encryptionKey(): Buffer {
    const secret = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
    if (!secret) throw new ServiceUnavailableException("Google Calendar token encryption is not configured.");
    return createHash("sha256").update(secret).digest();
  }

  private encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
  }

  private decrypt(value: string): string {
    try {
      const [ivValue, tagValue, encryptedValue] = value.split(".");
      const decipher = createDecipheriv("aes-256-gcm", this.encryptionKey(), Buffer.from(ivValue, "base64url"));
      decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
      return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8");
    } catch {
      throw new ServiceUnavailableException("The stored Google Calendar token could not be decrypted. Check the API encryption key.");
    }
  }
}

class GoogleApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "GoogleApiError";
  }
}
