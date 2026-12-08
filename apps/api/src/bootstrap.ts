import "dotenv/config";
import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

export async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Number of reverse proxies in front of the API, so req.ip (used by the
  // login rate limiter) is the real client IP rather than the proxy's.
  // Railway alone = 1; Vercel rewrite -> Railway = 2.
  const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  app.getHttpAdapter().getInstance().set("trust proxy", Number.isFinite(trustProxyHops) ? trustProxyHops : 1);

  app.setGlobalPrefix("api/v1");
  const allowedOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3010);
  await app.listen(port, "0.0.0.0");
  console.log(`BTF API listening on http://localhost:${port}/api/v1`);
}
