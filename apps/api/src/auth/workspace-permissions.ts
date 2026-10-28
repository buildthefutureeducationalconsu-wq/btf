import { SetMetadata } from "@nestjs/common";

export const WORKSPACE_MODULES = ["HOME", "PROJECTS", "RESEARCH", "CASES", "TASKS", "CHAT", "CONNECT"] as const;
export type WorkspaceModule = (typeof WORKSPACE_MODULES)[number];
export type WorkspacePermission = `${WorkspaceModule}_${"VIEW" | "MANAGE"}`;

export const WORKSPACE_MODULE_KEY = "workspace-module-access";
export const WorkspaceModuleAccess = (module: WorkspaceModule) => SetMetadata(WORKSPACE_MODULE_KEY, module);

export const DEFAULT_STAFF_PERMISSIONS: WorkspacePermission[] = [
  "HOME_VIEW",
  "TASKS_VIEW",
  "TASKS_MANAGE",
  "RESEARCH_VIEW",
  "RESEARCH_MANAGE",
  "CASES_VIEW",
  "CASES_MANAGE",
  "CHAT_VIEW",
  "CHAT_MANAGE",
];

export const PERMISSION_OPTIONS: { module: WorkspaceModule; label: string; description: string }[] = [
  { module: "HOME", label: "Home dashboard", description: "View workspace activity summaries and your next steps." },
  { module: "TASKS", label: "Tasks & activity", description: "View, assign, update, and discuss workspace tasks." },
  { module: "PROJECTS", label: "Projects", description: "View projects and manage project settings." },
  { module: "RESEARCH", label: "Research library", description: "View and maintain school and service research." },
  { module: "CASES", label: "Student cases", description: "View and manage student applications and milestones." },
  { module: "CONNECT", label: "Connect", description: "Manage staff cards, event leads, and Connect analytics." },
  { module: "CHAT", label: "Team chat", description: "Read conversations and send messages." },
];

export function isWorkspacePermission(value: unknown): value is WorkspacePermission {
  return typeof value === "string" && WORKSPACE_MODULES.some((module) => value === `${module}_VIEW` || value === `${module}_MANAGE`);
}
