import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Use Neon's direct connection for Prisma migrations when available.
    // The application runtime continues to use DATABASE_URL (pooled).
    url: process.env.DIRECT_DATABASE_URL ?? env("DATABASE_URL"),
  },
});
