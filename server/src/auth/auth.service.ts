import { Injectable, Logger, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { config } from '../config';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  static hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  static hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async login(
    username: string,
    password: string,
    ip: string,
    userAgent: string,
  ): Promise<{ tokens: IssuedTokens; profile: any }> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ username }, { email: username }] },
      include: { role: true, employee: { select: { id: true, fullName: true } } },
    });

    if (!user) {
      await this.audit.recordAnonymous({
        ip,
        userAgent,
        action: 'LOGIN',
        status: 'failed',
        severity: 'warning',
        description: `محاولة دخول باسم غير موجود: ${username}`,
      });
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new UnprocessableEntityException({
        code: 'ACCOUNT_LOCKED',
        message: 'الحساب مقفل مؤقتاً بسبب محاولات دخول فاشلة متكررة',
        lockedUntil: user.lockedUntil,
      });
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException({ code: 'USER_INACTIVE', message: 'الحساب غير نشط، راجع مدير النظام' });
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      const failed = user.failedLoginCount + 1;
      const shouldLock = failed >= config.maxFailedLogins;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed,
          lockedUntil: shouldLock ? new Date(Date.now() + config.lockMinutes * 60_000) : null,
          status: shouldLock ? 'locked' : user.status,
        },
      });
      await this.audit.recordAnonymous({
        ip,
        userAgent,
        action: 'LOGIN',
        status: 'failed',
        severity: shouldLock ? 'critical' : 'warning',
        actorName: user.fullName,
        description: shouldLock
          ? `قفل الحساب بعد ${failed} محاولات فاشلة`
          : `كلمة مرور خاطئة للمستخدم ${user.username} (${failed})`,
      });
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, status: 'active', lastLoginAt: new Date() },
    });

    const tokens = await this.createSession(user.id, ip, userAgent);

    await this.audit.recordAnonymous({
      ip,
      userAgent,
      action: 'LOGIN',
      actorName: user.fullName,
      description: `تسجيل دخول ناجح للمستخدم ${user.username}`,
    });

    return {
      tokens,
      profile: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        roleId: user.roleId,
        roleName: user.role.name,
        isSystemAdmin: user.role.isSystemAdmin,
        employeeId: user.employeeId,
        orgId: user.primaryOrgId,
        mustResetPassword: user.mustResetPassword,
      },
    };
  }

  async createSession(userId: string, ip: string, userAgent: string): Promise<IssuedTokens> {
    const refreshToken = randomBytes(48).toString('hex');
    const refreshExpiresAt = new Date(Date.now() + config.refreshTtlDays * 86_400_000);

    const session = await this.prisma.userSession.create({
      data: {
        userId,
        refreshTokenHash: AuthService.hashToken(refreshToken),
        ipAddress: ip.slice(0, 64),
        userAgent: userAgent.slice(0, 500),
        expiresAt: refreshExpiresAt,
      },
    });

    const accessToken = await this.jwt.signAsync(
      { sub: userId, sid: session.id, typ: 'access' },
      { secret: config.accessSecret, expiresIn: config.accessTtl },
    );

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  async refresh(refreshToken: string | undefined, ip: string, userAgent: string): Promise<IssuedTokens> {
    if (!refreshToken) {
      throw new UnauthorizedException({ code: 'NO_REFRESH_TOKEN', message: 'جلسة غير موجودة' });
    }
    const session = await this.prisma.userSession.findUnique({
      where: { refreshTokenHash: AuthService.hashToken(refreshToken) },
      include: { user: true },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() < Date.now() ||
      session.user.status !== 'active'
    ) {
      throw new UnauthorizedException({ code: 'SESSION_EXPIRED', message: 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى' });
    }

    // Rotation: the presented refresh token dies with the old session.
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return this.createSession(session.userId, ip, userAgent);
  }

  async logout(sessionId: string | undefined, userId: string, ip: string, userAgent: string): Promise<void> {
    if (sessionId) {
      await this.prisma.userSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.recordAnonymous({
      ip,
      userAgent,
      action: 'LOGOUT',
      description: `تسجيل خروج المستخدم ${userId}`,
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'كلمة المرور الحالية غير صحيحة' });
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await AuthService.hashPassword(newPassword),
        mustResetPassword: false,
      },
    });
    // Force re-authentication everywhere.
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        role: { include: { permissions: { include: { targets: true, fieldRules: true } } } },
        employee: { select: { id: true, fullName: true, jobTitle: true } },
        primaryOrg: { select: { id: true, name: true } },
      },
    });
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      jobTitle: user.jobTitle,
      roleId: user.roleId,
      roleName: user.role.name,
      isSystemAdmin: user.role.isSystemAdmin,
      employee: user.employee,
      org: user.primaryOrg,
      mustResetPassword: user.mustResetPassword,
      lastLoginAt: user.lastLoginAt,
      permissions: user.role.permissions.map((permission) => ({
        moduleId: permission.moduleId,
        canView: permission.canView,
        canCreate: permission.canCreate,
        canEdit: permission.canEdit,
        canDelete: permission.canDelete,
        canApprove: permission.canApprove,
        canExport: permission.canExport,
        canViewConfidential: permission.canViewConf,
        canAssign: permission.canAssign,
        canReopen: permission.canReopen,
        canViewAuditLog: permission.canViewAuditLog,
        dataScope: permission.dataScope,
        scopeTargetIds: permission.targets.map((target) => target.orgEntityId),
        fields: Object.fromEntries(permission.fieldRules.map((rule) => [rule.fieldKey, rule.accessLevel])),
      })),
    };
  }
}
