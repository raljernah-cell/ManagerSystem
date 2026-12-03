import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANY_PERMISSION_KEY,
  AuthUser,
  AuthedRequest,
  CRUD_MODULE_KEY,
  IS_PUBLIC_KEY,
  PermissionRow,
} from './auth-context';

interface AccessTokenPayload {
  sub: string;
  sid: string;
  typ: 'access';
}

/**
 * Verifies the bearer access token, then reloads the principal from PostgreSQL
 * on every request so disabling a user or changing a role takes effect
 * immediately (no stale permissions cached in the token).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException({ code: 'MISSING_TOKEN', message: 'رمز الدخول مطلوب' });
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: config.accessSecret,
      });
    } catch {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'رمز الدخول غير صالح أو منتهي' });
    }
    if (payload.typ !== 'access') {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'نوع الرمز غير صحيح' });
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          include: {
            role: {
              include: {
                permissions: { include: { targets: true, fieldRules: true } },
              },
            },
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException({ code: 'SESSION_REVOKED', message: 'انتهت الجلسة، يرجى تسجيل الدخول' });
    }
    if (session.user.status !== 'active') {
      throw new UnauthorizedException({ code: 'USER_INACTIVE', message: 'الحساب غير نشط' });
    }

    const permissions: Record<string, PermissionRow> = {};
    for (const permission of session.user.role.permissions) {
      permissions[permission.moduleId] = {
        moduleId: permission.moduleId,
        canView: permission.canView,
        canCreate: permission.canCreate,
        canEdit: permission.canEdit,
        canDelete: permission.canDelete,
        canApprove: permission.canApprove,
        canExport: permission.canExport,
        canViewConf: permission.canViewConf,
        canAssign: permission.canAssign,
        canReopen: permission.canReopen,
        canViewAuditLog: permission.canViewAuditLog,
        dataScope: permission.dataScope,
        targetOrgIds: permission.targets.map((target) => target.orgEntityId),
        fieldRules: Object.fromEntries(
          permission.fieldRules.map((rule) => [rule.fieldKey, rule.accessLevel]),
        ),
      };
    }

    const user: AuthUser = {
      id: session.user.id,
      username: session.user.username,
      email: session.user.email,
      fullName: session.user.fullName,
      roleId: session.user.roleId,
      roleName: session.user.role.name,
      isSystemAdmin: session.user.role.isSystemAdmin,
      employeeId: session.user.employeeId,
      orgId: session.user.primaryOrgId,
      sessionId: session.id,
      permissions,
    };

    request.user = user;
    request.sessionId = session.id;
    return true;
  }
}

const ACTION_BY_METHOD: Record<string, keyof PermissionRow> = {
  GET: 'canView',
  HEAD: 'canView',
  POST: 'canCreate',
  PUT: 'canEdit',
  PATCH: 'canEdit',
  DELETE: 'canDelete',
};

/**
 * Server-side RBAC. Deny-by-default: a controller without declared module
 * metadata is only reachable by authenticated users, and a missing permission
 * row is a refusal — never a fallback to administrator rights.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const user = context.switchToHttp().getRequest<AuthedRequest>().user;
    if (!user) throw new UnauthorizedException();
    if (user.isSystemAdmin) return true;

    const anyPermission = this.reflector.getAllAndOverride<string[]>(ANY_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const moduleId = this.reflector.getAllAndOverride<string>(CRUD_MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!moduleId && !anyPermission) return true;

    const method = context.switchToHttp().getRequest().method as string;
    const ability = ACTION_BY_METHOD[method] ?? 'canView';

    const candidates = anyPermission ?? (moduleId ? [moduleId] : []);
    const granted = candidates.some((id) => {
      const permission = user.permissions[id];
      if (!permission) return false;
      if (permission.dataScope === 'own' && ability !== 'canView') {
        // Mutating another scope is still governed by the boolean flag below.
      }
      return permission[ability] === true;
    });

    if (!granted) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: 'لا تملك الصلاحية لتنفيذ هذا الإجراء',
        module: moduleId ?? candidates.join(','),
      });
    }
    return true;
  }
}

// Re-exported for readability in module files.
export const permissionKeys = Object.keys(ACTION_BY_METHOD);
