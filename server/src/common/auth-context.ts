import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Request } from 'express';
import { DataScope } from '@prisma/client';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const CRUD_MODULE_KEY = 'crudModule';
/** Declares which RBAC module id guards every route of a controller. */
export const CrudModule = (moduleId: string) => SetMetadata(CRUD_MODULE_KEY, moduleId);

export const ANY_PERMISSION_KEY = 'anyPermission';
export const AnyPermission = (...moduleIds: string[]) => SetMetadata(ANY_PERMISSION_KEY, moduleIds);

export interface PermissionRow {
  moduleId: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  canViewConf: boolean;
  canAssign: boolean;
  canReopen: boolean;
  canViewAuditLog: boolean;
  dataScope: DataScope;
  targetOrgIds: string[];
  fieldRules: Record<string, 'hidden' | 'read_only' | 'write'>;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  employeeId: string | null;
  orgId: string | null;
  sessionId: string;
  permissions: Record<string, PermissionRow>;
}

export interface RequestContext {
  user: AuthUser;
  ip: string;
  userAgent: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionId?: string;
}

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const request = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!request.user) {
    throw new Error('CurrentUser used on a route without an authenticated user');
  }
  return request.user;
});

export const Ctx = createParamDecorator((_data: unknown, ctx: ExecutionContext): RequestContext => {
  const request = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!request.user) {
    throw new Error('Ctx used on a route without an authenticated user');
  }
  return {
    user: request.user,
    ip: request.ip ?? '',
    userAgent: String(request.headers['user-agent'] ?? '').slice(0, 500),
  };
});
