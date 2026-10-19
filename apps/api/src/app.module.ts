import { Module } from "@nestjs/common";
import { HealthModule } from "./health/health.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { ConnectModule } from "./connect/connect.module.js";
import { MailModule } from "./mail/mail.module.js";
import { TasksModule } from "./tasks/tasks.module.js";
import { ProjectsModule } from "./projects/projects.module.js";
import { ResearchModule } from "./research/research.module.js";
import { CasesModule } from "./cases/cases.module.js";

@Module({
  imports: [PrismaModule, HealthModule, AuthModule, ConnectModule, MailModule, TasksModule, ProjectsModule, ResearchModule, CasesModule],
})
export class AppModule {}
