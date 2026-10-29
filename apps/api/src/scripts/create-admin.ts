import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import * as argon2 from "argon2";
import { PrismaClient, UserRole } from "../generated/prisma/client.js";

async function main(): Promise<void> {
  const email = process.env.BTF_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BTF_BOOTSTRAP_ADMIN_PASSWORD;
  const databaseUrl = process.env.DATABASE_URL;

  if (!email || !password || !databaseUrl) {
    console.error("Set BTF_BOOTSTRAP_ADMIN_EMAIL, BTF_BOOTSTRAP_ADMIN_PASSWORD, and DATABASE_URL in apps/api/.env first.");
    process.exitCode = 1;
    return;
  }
  if (password.length < 12) {
    console.error("Use an admin password with at least 12 characters.");
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  try {
    const existing = await prisma.userProfile.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new Error("An account with this email already exists; the bootstrap command will not change it.");
    }

    await prisma.userProfile.create({
      data: {
        email,
        displayName: email.split("@")[0] || "BTF Admin",
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        role: UserRole.ADMIN,
      },
    });
    console.log(`Created BTF Connect admin account for ${email}. Remove BTF_BOOTSTRAP_ADMIN_PASSWORD from apps/api/.env now.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Could not create the admin account.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
