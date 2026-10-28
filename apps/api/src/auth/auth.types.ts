import type { Request } from "express";
import type { UserRole } from "../generated/prisma/client.js";

export type AdminIdentity = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  permissions: string[];
};

export type AdminRequest = Request & { adminIdentity?: AdminIdentity };
