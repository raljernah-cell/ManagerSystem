import {
  Controller,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/auth-context';
import { PrismaService } from '../prisma/prisma.service';

export interface NotifyInput {
  /** Employee the alert is about; a user must be linked to it or nothing is written. */
  recipientEmployeeId?: string | null;
  /** Actor of the change: nobody is notified about their own action. */
  actorUserId?: string | null;
  title: string;
  body?: string | null;
  /** SPA module id the alert points at (`tasks`, `correspondence`, `risks`). */
  module?: string | null;
  entityId?: string | null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes one alert for the user behind an employee record. It is deliberately
   * best-effort: the business write has already been committed, so a missing
   * login account or a failed insert is logged instead of failing that write.
   */
  async notify(input: NotifyInput): Promise<void> {
    const employeeId = String(input.recipientEmployeeId ?? '').trim();
    const title = String(input.title ?? '').trim();
    if (!employeeId || !title) return;

    try {
      const recipient = await this.prisma.user.findFirst({
        where: { employeeId, status: 'active' },
        select: { id: true },
      });
      if (!recipient || recipient.id === input.actorUserId) return;

      await this.prisma.notification.create({
        data: {
          recipientUserId: recipient.id,
          title: title.slice(0, 255),
          body: String(input.body ?? '').trim().slice(0, 1000) || null,
          module: input.module ?? null,
          entityId: input.entityId ?? null,
        },
      });
    } catch (error) {
      this.logger.warn(
        `notification for employee ${employeeId} was not created: ${(error as Error)?.message ?? error}`,
      );
    }
  }

  async list(user: AuthUser, unreadOnly: boolean) {
    const where = { recipientUserId: user.id, ...(unreadOnly ? { isRead: false } : {}) };
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.notification.count({ where: { recipientUserId: user.id, isRead: false } }),
    ]);
    return { items, unreadCount, total: items.length };
  }

  async markRead(user: AuthUser, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, recipientUserId: user.id },
    });
    if (!notification) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'التنبيه غير موجود' });
    }
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllRead(user: AuthUser) {
    await this.prisma.notification.updateMany({
      where: { recipientUserId: user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { ok: true };
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('unreadOnly') unreadOnly?: string) {
    return this.notifications.list(user, unreadOnly === 'true');
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.notifications.markRead(user, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user);
  }
}

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
