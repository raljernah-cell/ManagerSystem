import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from './common/auth-context';
import { PrismaService } from './prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    let database = 'up';
    try {
      await this.prisma.ping();
    } catch {
      database = 'down';
    }
    if (database === 'down') {
      throw new ServiceUnavailableException({
        status: 'degraded',
        database,
        timestamp: new Date().toISOString(),
      });
    }
    return {
      status: 'ok',
      database,
      version: '1.0.0',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
