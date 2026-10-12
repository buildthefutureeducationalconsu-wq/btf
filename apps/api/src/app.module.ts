import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { ConnectModule } from "./connect/connect.module.js";
import { MailModule } from "./mail/mail.module.js";

@Module({
  imports: [PrismaModule, HealthModule, AuthModule, ConnectModule, MailModule],
})
export class AppModule {}
