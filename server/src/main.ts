import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { networkInterfaces } from 'os';
import { AppModule } from './app.module';
import { config } from './config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const logger = new Logger('HIMS-API');

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidUnknownValues: false }),
  );
  app.enableCors({
    origin: config.corsOrigins.length ? config.corsOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });
  app.enableShutdownHooks();

  await app.listen(config.port, config.host);

  const addresses = new Set<string>();
  for (const list of Object.values(networkInterfaces())) {
    for (const entry of list ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) addresses.add(entry.address);
    }
  }
  logger.log(`API ready on http://${config.host}:${config.port}/api/v1`);
  for (const address of addresses) {
    logger.log(`LAN access: http://${address}:${config.port}/api/v1`);
  }
  if (!config.corsOrigins.length) {
    logger.warn('CORS_ORIGINS is empty: every browser origin is accepted. Set it before production.');
  }
}

bootstrap().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[hims-api] failed to start:', error);
  process.exit(1);
});
