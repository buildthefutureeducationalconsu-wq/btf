import type { AdminUser } from "./types.js";

export type WorkspaceModule = "HOME" | "PROJECTS" | "RESEARCH" | "CASES" | "TASKS" | "CHAT" | "CONNECT";

export function hasPermission(user: AdminUser, module: WorkspaceModule, level: "VIEW" | "MANAGE" = "VIEW"): boolean {
  if (user.role === "ADMIN") return true;
  if (user.permissions.includes(`${module}_MANAGE`)) return true;
  return level === "VIEW" && user.permissions.includes(`${module}_VIEW`);
}
