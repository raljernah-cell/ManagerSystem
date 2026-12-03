import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { config } from './config';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard, PermissionsGuard } from './common/guards';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { OrgModule } from './org/org.module';
import { EmployeesModule } from './employees/employees.module';
import { TasksModule } from './tasks/tasks.module';
import { CorrespondenceModule } from './correspondence/correspondence.module';
import { MeetingsModule } from './meetings/meetings.module';
import { RisksModule } from './risks/risks.module';
import { QualityModule } from './quality/quality.module';
import { ArchiveModule } from './archive/archive.module';
import { SettingsModule } from './settings/settings.module';
import { IamModule } from './iam/iam.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReferenceModule } from './reference/reference.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    JwtModule.register({ global: true, secret: config.accessSecret }),
    PrismaModule,
    CommonModule,
    AuthModule,
    OrgModule,
    EmployeesModule,
    TasksModule,
    CorrespondenceModule,
    MeetingsModule,
    RisksModule,
    QualityModule,
    ArchiveModule,
    SettingsModule,
    IamModule,
    DashboardModule,
    NotificationsModule,
    ReferenceModule,
    StorageModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
