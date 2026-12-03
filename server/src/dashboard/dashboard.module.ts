import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/auth-context';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: ScopeService,
  ) {}

  /** A module the user cannot view contributes nothing rather than leaking counts. */
  private async safeWhere(user: AuthUser, moduleId: string, options: any = {}) {
    try {
      if (!user.isSystemAdmin && !user.permissions[moduleId]) return { id: '__denied__' };
      return await this.scope.buildWhere(user, moduleId, options);
    } catch {
      return { id: '__denied__' };
    }
  }

  async summary(user: AuthUser) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAhead = new Date(today.getTime() + 7 * 86_400_000);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [taskWhere, riskWhere, corrWhere, meetingWhere, employeeWhere, qualityWhere, archiveWhere] =
      await Promise.all([
        this.safeWhere(user, 'tasks', { orgFields: ['orgEntityId'], assigneeField: 'assigneeEmployeeId', creatorField: 'createdByUserId' }),
        this.safeWhere(user, 'risks', { orgFields: ['orgEntityId'], assigneeField: 'ownerEmployeeId' }),
        this.safeWhere(user, 'correspondence', { orgFields: ['senderOrgId', 'receiverOrgId'], creatorField: 'createdByUserId' }),
        this.safeWhere(user, 'meetings', { orgFields: ['orgEntityId'] }),
        this.safeWhere(user, 'employees', { orgFields: ['orgEntityId'] }),
        this.safeWhere(user, 'quality', { orgFields: ['orgEntityId'], creatorField: 'createdByUserId' }),
        this.safeWhere(user, 'archive', { orgFields: ['orgEntityId'] }),
      ]);

    const open = { deletedAt: null };
    const [taskStatuses, riskLevels, corrStatuses] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['statusId'],
        where: { AND: [taskWhere, open] },
        _count: { _all: true },
      }),
      this.prisma.risk.groupBy({
        by: ['inherentLevel'],
        where: { AND: [riskWhere, open] },
        _count: { _all: true },
      }),
      this.prisma.correspondence.groupBy({
        by: ['statusId'],
        where: { AND: [corrWhere, open] },
        _count: { _all: true },
      }),
    ]);

    const statusIds = [...new Set([...taskStatuses, ...corrStatuses].map((row) => row.statusId))];
    const lookups = await this.prisma.lookupItem.findMany({ where: { id: { in: statusIds } } });
    const label = new Map(lookups.map((item) => [item.id, item.label]));

    const statusMap = (rows: { statusId: string; _count: { _all: number } }[]) =>
      rows.map((row) => ({
        statusId: row.statusId,
        label: label.get(row.statusId) ?? row.statusId,
        count: row._count._all,
      }));

    const [
      overdueTasks,
      completedTasks,
      myTasks,
      upcomingMeetings,
      employees,
      qualityThisMonth,
      archived,
      pendingCorrespondence,
    ] = await Promise.all([
      this.prisma.task.count({
        where: { AND: [taskWhere, open, { dueDate: { lt: today } }, { progress: { lt: 100 } }] },
      }),
      this.prisma.task.count({ where: { AND: [taskWhere, open, { progress: 100 }] } }),
      user.employeeId
        ? this.prisma.task.count({
            where: { AND: [taskWhere, open, { assigneeEmployeeId: user.employeeId }, { progress: { lt: 100 } }] },
          })
        : Promise.resolve(0),
      this.prisma.meeting.count({
        where: {
          AND: [meetingWhere, open, { meetingDate: { gte: today, lte: weekAhead } }, { status: { not: 'cancelled' } }],
        },
      }),
      this.prisma.employee.count({ where: { AND: [employeeWhere, { deletedAt: null }] } }),
      this.prisma.qualityRecord.count({ where: { AND: [qualityWhere, { createdAt: { gte: monthStart } }] } }),
      this.prisma.archiveItem.count({ where: archiveWhere }),
      this.prisma.correspondence.count({ where: { AND: [corrWhere, open] } }),
    ]);

    const totalTasks = taskStatuses.reduce((sum, row) => sum + row._count._all, 0);

    return {
      generatedAt: new Date().toISOString(),
      scope: user.isSystemAdmin ? 'all' : 'restricted',
      tasks: {
        total: totalTasks,
        overdue: overdueTasks,
        completed: completedTasks,
        assignedToMe: myTasks,
        byStatus: statusMap(taskStatuses),
      },
      risks: {
        total: riskLevels.reduce((sum, row) => sum + row._count._all, 0),
        byLevel: riskLevels.map((row) => ({ level: row.inherentLevel, count: row._count._all })),
      },
      correspondence: { total: pendingCorrespondence, byStatus: statusMap(corrStatuses) },
      meetings: { upcomingNext7Days: upcomingMeetings },
      employees: { active: employees },
      quality: { recordsThisMonth: qualityThisMonth },
      archive: { items: archived },
    };
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser) {
    return this.dashboard.summary(user);
  }
}

@Module({
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
