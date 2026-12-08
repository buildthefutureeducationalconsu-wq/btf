import { createHash } from "node:crypto";
import { ForbiddenException } from "@nestjs/common";
import type { Request } from "express";

export const ADMIN_SESSION_COOKIE = "btf_admin_session";
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readSessionCookie(request: Request): string | null {
  const header = request.headers.cookie;
  if (!header) return null;

  const prefix = `${ADMIN_SESSION_COOKIE}=`;
  const value = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
  if (!value) return null;

  try {
    return decodeURIComponent(value.slice(prefix.length)) || null;
  } catch {
    return null;
  }
}

export function assertTrustedOrigin(request: Request): void {
  const origin = request.headers.origin;
  const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  if (!origin || !allowedOrigins.includes(origin)) {
    console.warn(`Rejected request origin "${origin ?? "(none)"}"; allowed: ${allowedOrigins.join(", ")}`);
    throw new ForbiddenException("Request origin is not allowed.");
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/v1",
    maxAge: ADMIN_SESSION_TTL_MS,
  };
}
