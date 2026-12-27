import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { WEB_DIST, hasGame, networkAddresses, port } from './network';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({ origin: (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',') });
  app.enableShutdownHooks();
  // v0.30: the built game itself, so that friends only need this one address.
  const game = hasGame();
  if (game) app.useStaticAssets(WEB_DIST);
  await app.listen(port());
  Logger.log(`SHADOW FRONT server listening on http://localhost:${port()}`, 'Bootstrap');
  if (!game) return Logger.log('No built game found: "pnpm online" builds it and starts this server', 'Bootstrap');
  for (const url of networkAddresses()) Logger.log(`Friends in your network open ${url}`, 'Bootstrap');
}

bootstrap().catch((err) => {
  Logger.error(err, 'Bootstrap');
  process.exit(1);
});
