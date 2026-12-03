import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { DataScope } from '@prisma/client';
import {
  AuthUser,
  Ctx,
  CrudModule,
  CurrentUser,
  RequestContext,
} from '../common/auth-context';
import { AuditService } from '../common/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';

const USER_SELECT = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  jobTitle: true,
  phone: true,
  status: true,
  mustResetPassword: true,
  lastLoginAt: true,
  createdAt: true,
  roleId: true,
  role: { select: { id: true, name: true, code: true, isSystemAdmin: true } },
  employee: { select: { id: true, fullName: true } },
  primaryOrg: { select: { id: true, name: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  list(query: { search?: string; status?: string; page?: string; pageSize?: string }) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 25) || 25));
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { username: { contains: query.search, mode: 'insensitive' } },
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    return Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]).then(([items, total]) => ({ items, total, page, pageSize }));
  }

  async create(ctx: RequestContext, body: Record<string, unknown>) {
    const username = String(body.username ?? '').trim().toLowerCase();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const fullName = String(body.fullName ?? '').trim();
    const roleId = String(body.roleId ?? '');

    if (!username || !email || !fullName || !roleId) {
      throw new BadRequestException({
        code: 'MISSING_FIELDS',
        message: 'اسم المستخدم والبريد والاسم والدور مطلوبة',
      });
    }
    if (password.length < 10) {
      throw new BadRequestException({ code: 'WEAK_PASSWORD', message: 'كلمة المرور يجب أن تكون 10 أحرف على الأقل' });
    }
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new BadRequestException({ code: 'UNKNOWN_ROLE', message: 'الدور غير موجود' });

    const duplicate = await this.prisma.user.findFirst({ where: { OR: [{ username }, { email }] } });
    if (duplicate) {
      throw new ConflictException({ code: 'DUPLICATE_USER', message: 'اسم المستخدم أو البريد مستخدم مسبقاً' });
    }

    const user = await this.prisma.user.create({
      data: {
        username,
        email,
        fullName,
        roleId,
        jobTitle: body.jobTitle ? String(body.jobTitle) : null,
        phone: body.phone ? String(body.phone) : null,
        employeeId: body.employeeId ? String(body.employeeId) : null,
        primaryOrgId: body.primaryOrgId ? String(body.primaryOrgId) : null,
        passwordHash: await AuthService.hashPassword(password),
        mustResetPassword: true,
        status: 'active',
      },
      select: USER_SELECT,
    });

    await this.audit.record(ctx, {
      module: 'setting_users',
      action: 'CREATE',
      entityType: 'مستخدم',
      entityId: user.id,
      entityName: user.fullName,
      description: `إنشاء حساب ${username}`,
      severity: 'warning',
    });
    return user;
  }

  async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const existing = await this.prisma.user.findUnique({ where: { id }, select: USER_SELECT });
    if (!existing) throw new BadRequestException({ code: 'NOT_FOUND', message: 'المستخدم غير موجود' });

    const data: any = {};
    for (const field of ['fullName', 'email', 'jobTitle', 'phone', 'employeeId', 'primaryOrgId', 'roleId', 'status']) {
      if (field in body) data[field] = body[field] === '' ? null : body[field];
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    // Prevent locking yourself out of the system.
    if (id === ctx.user.id && (data.status === 'inactive' || data.roleId)) {
      throw new ForbiddenException({ code: 'SELF_LOCKOUT', message: 'لا يمكنك تعطيل حسابك أو تغيير دورك بنفسك' });
    }

    const user = await this.prisma.user.update({ where: { id }, data, select: USER_SELECT });

    // Role or status changes revoke live sessions immediately.
    if (data.roleId || data.status) {
      await this.prisma.userSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.audit.record(ctx, {
      module: 'setting_users',
      action: 'UPDATE',
      entityType: 'مستخدم',
      entityId: id,
      entityName: user.fullName,
      description: 'تحديث حساب مستخدم',
      changes: { fields: Object.keys(data) },
      severity: 'warning',
    });
    return user;
  }

  async resetPassword(ctx: RequestContext, id: string, newPassword: string) {
    if (!newPassword || newPassword.length < 10) {
      throw new BadRequestException({ code: 'WEAK_PASSWORD', message: 'كلمة المرور يجب أن تكون 10 أحرف على الأقل' });
    }
    await this.prisma.user.update({
      where: { id },
      data: {
        passwordHash: await AuthService.hashPassword(newPassword),
        mustResetPassword: true,
        failedLoginCount: 0,
        lockedUntil: null,
        status: 'active',
      },
    });
    await this.prisma.userSession.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record(ctx, {
      module: 'setting_users',
      action: 'SECURITY',
      entityType: 'مستخدم',
      entityId: id,
      description: 'إعادة تعيين كلمة المرور وإبطال الجلسات',
      severity: 'critical',
    });
    return { ok: true };
  }
}

@CrudModule('setting_users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: any) {
    return this.users.list(query);
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body() body: Record<string, unknown>) {
    return this.users.create(ctx, body);
  }

  @Patch(':id')
  update(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.users.update(ctx, id, body);
  }

  @Post(':id/reset-password')
  resetPassword(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: { newPassword?: string }) {
    return this.users.resetPassword(ctx, id, String(body?.newPassword ?? ''));
  }
}

const ALLOWED_SCOPES: DataScope[] = ['all', 'branch', 'department', 'section', 'own'];

interface PermissionInput {
  moduleId: string;
  canView?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canExport?: boolean;
  canViewConfidential?: boolean;
  canAssign?: boolean;
  canReopen?: boolean;
  canViewAuditLog?: boolean;
  dataScope?: DataScope;
  scopeTargetIds?: string[];
  fields?: Record<string, 'hidden' | 'read_only' | 'write'>;
}

@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.role
      .findMany({
        orderBy: { createdAt: 'asc' },
        include: {
          permissions: { include: { targets: true, fieldRules: true } },
          _count: { select: { users: true } },
        },
      })
      .then((items) => ({ items, total: items.length }));
  }

  private buildPermissionRows(permissions: PermissionInput[]) {
    return permissions.map((permission) => ({
      moduleId: String(permission.moduleId),
      canView: Boolean(permission.canView),
      canCreate: Boolean(permission.canCreate),
      canEdit: Boolean(permission.canEdit),
      canDelete: Boolean(permission.canDelete),
      canApprove: Boolean(permission.canApprove),
      canExport: Boolean(permission.canExport),
      canViewConf: Boolean(permission.canViewConfidential),
      canAssign: Boolean(permission.canAssign),
      canReopen: Boolean(permission.canReopen),
      canViewAuditLog: Boolean(permission.canViewAuditLog),
      dataScope: ALLOWED_SCOPES.includes(permission.dataScope as DataScope)
        ? (permission.dataScope as DataScope)
        : 'department',
      targets: {
        create: (permission.scopeTargetIds ?? []).map((orgEntityId) => ({ orgEntityId })),
      },
      fieldRules: {
        create: Object.entries(permission.fields ?? {}).map(([fieldKey, accessLevel]) => ({
          fieldKey,
          accessLevel,
        })),
      },
    }));
  }

  async create(ctx: RequestContext, body: Record<string, unknown>) {
    const code = String(body.code ?? '').trim();
    const name = String(body.name ?? '').trim();
    if (!code || !name) {
      throw new BadRequestException({ code: 'MISSING_FIELDS', message: 'رمز الدور واسمه مطلوبان' });
    }
    const permissions = Array.isArray(body.permissions) ? (body.permissions as PermissionInput[]) : [];
    const role = await this.prisma.role.create({
      data: {
        code,
        name,
        description: body.description ? String(body.description) : null,
        isSystemAdmin: false,
        permissions: { create: this.buildPermissionRows(permissions) },
      },
      include: { permissions: { include: { targets: true, fieldRules: true } } },
    });
    await this.audit.record(ctx, {
      module: 'setting_roles',
      action: 'CREATE',
      entityType: 'دور',
      entityId: role.id,
      entityName: role.name,
      description: 'إنشاء دور ومصفوفة صلاحيات',
      severity: 'warning',
    });
    return role;
  }

  async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new BadRequestException({ code: 'NOT_FOUND', message: 'الدور غير موجود' });
    if (role.isSystemAdmin) {
      throw new ForbiddenException({
        code: 'SYSTEM_ROLE',
        message: 'لا يمكن تعديل صلاحيات دور مدير النظام',
      });
    }

    const permissions = Array.isArray(body.permissions) ? (body.permissions as PermissionInput[]) : null;
    const data: any = {};
    if (body.name) data.name = String(body.name);
    if (body.description !== undefined) data.description = body.description ? String(body.description) : null;
    if (permissions) {
      data.permissions = {
        deleteMany: {},
        create: this.buildPermissionRows(permissions),
      };
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.role.update({
        where: { id },
        data,
        include: { permissions: { include: { targets: true, fieldRules: true } } },
      });
      if (permissions) {
        // Permission changes must not leave stale sessions with old rights.
        const users = await tx.user.findMany({ where: { roleId: id }, select: { id: true } });
        if (users.length) {
          await tx.userSession.updateMany({
            where: { userId: { in: users.map((user) => user.id) }, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
      return saved;
    });

    await this.audit.record(ctx, {
      module: 'setting_roles',
      action: 'UPDATE',
      entityType: 'دور',
      entityId: id,
      entityName: updated.name,
      description: 'تحديث مصفوفة صلاحيات دور',
      severity: 'critical',
    });
    return updated;
  }
}

@CrudModule('setting_roles')
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  list() {
    return this.roles.list();
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body() body: Record<string, unknown>) {
    return this.roles.create(ctx, body);
  }

  @Patch(':id')
  update(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.roles.update(ctx, id, body);
  }
}

@CrudModule('setting_audit')
@Controller('audit-logs')
export class AuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    const permission = user.permissions['setting_audit'];
    if (!user.isSystemAdmin && !permission?.canViewAuditLog) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: 'لا تملك صلاحية الاطلاع على سجل التدقيق',
      });
    }
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(query.pageSize ?? 50) || 50));
    return this.audit.list({
      page,
      pageSize,
      module: query.module ? String(query.module) : undefined,
      actorUserId: query.actorUserId ? String(query.actorUserId) : undefined,
      from: query.from ? new Date(String(query.from)) : undefined,
      to: query.to ? new Date(String(query.to)) : undefined,
    });
  }
}

@Module({
  imports: [AuthModule],
  controllers: [UsersController, RolesController, AuditController],
  providers: [UsersService, RolesService],
})
export class IamModule {}
