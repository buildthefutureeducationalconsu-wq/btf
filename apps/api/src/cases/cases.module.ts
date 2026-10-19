import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { CasesController } from "./cases.controller.js";
import { CasesService } from "./cases.service.js";

@Module({ imports: [AuthModule, TasksModule], controllers: [CasesController], providers: [CasesService] })
export class CasesModule {}
