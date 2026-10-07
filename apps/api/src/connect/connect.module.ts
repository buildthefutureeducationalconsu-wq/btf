import { Module } from "@nestjs/common";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "../auth/auth.module.js";
import { ConnectAdminController } from "./connect-admin.controller.js";
import { ConnectAdminService } from "./connect-admin.service.js";
import { ConnectController } from "./connect.controller.js";
import { ConnectService } from "./connect.service.js";

@Module({
  imports: [AuthModule, ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }])],
  controllers: [ConnectController, ConnectAdminController],
  providers: [ConnectService, ConnectAdminService],
})
export class ConnectModule {}
