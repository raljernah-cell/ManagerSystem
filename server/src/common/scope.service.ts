import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, PermissionRow } from './auth-context';

export interface ScopeOptions {
  /** Columns pointing at OrgEntity used to narrow the row set (ORed). */
  orgFields?: string[];
  /** Column holding the employee the row is assigned to (for scope "own"). */
  assigneeField?: string;
  /** Column holding the creating user (for scope "own"). */
  creatorField?: string;
}

/**
 * Translates a role's data scope into a Prisma `where` fragment.
 * Scope is always applied on the server; the browser never supplies it.
 */
@Injectable()
export class ScopeService {
  constructor(private readonly prisma: PrismaService) {}

  permissionFor(user: AuthUser, moduleId: string): PermissionRow | null {
    return user.permissions[moduleId] ?? null;
  }

  /**
   * Returns the org entity ids visible to the user for a module, or `null`
   * when the scope is unrestricted ("all").
   */
  async visibleOrgIds(user: AuthUser, moduleId: string): Promise<string[] | null> {
    if (user.isSystemAdmin) return null;
    const permission = this.permissionFor(user, moduleId);
    if (!permission) return [];
    if (permission.dataScope === 'all') return null;

    const targets = permission.targetOrgIds ?? [];
    if (permission.dataScope === 'section') {
      return dedupe([...(user.orgId ? [user.orgId] : []), ...targets]);
    }

    const orgs = await this.prisma.orgEntity.findMany({
      select: { id: true, parentId: true, branchId: true },
    });
    const rootId = user.orgId;
    let scoped: string[] = [];

    if (rootId) {
      if (permission.dataScope === 'department') {
        scoped = this.subtree(orgs, rootId);
      } else if (permission.dataScope === 'branch') {
        const self = orgs.find((org) => org.id === rootId);
        const branchRoot = self?.branchId ?? rootId;
        scoped = dedupe([branchRoot, ...this.subtree(orgs, branchRoot), ...this.subtree(orgs, rootId)]);
      }
    }

    return dedupe([...scoped, ...targets]);
  }

  async buildWhere(user: AuthUser, moduleId: string, options: ScopeOptions = {}): Promise<Record<string, any>> {
    if (user.isSystemAdmin) return {};
    const permission = this.permissionFor(user, moduleId);
    if (!permission) {
      throw new ForbiddenException({ code: 'PERMISSION_DENIED', message: 'لا تملك صلاحية الوصول لهذه الوحدة' });
    }

    if (permission.dataScope === 'own') {
      const or: Record<string, any>[] = [];
      if (options.assigneeField && user.employeeId) {
        or.push({ [options.assigneeField]: user.employeeId });
      }
      if (options.creatorField) {
        or.push({ [options.creatorField]: user.id });
      }
      // A user with "own" scope and no employee link sees only what they created.
      return or.length ? { OR: or } : { id: '__none__' };
    }

    const allowed = await this.visibleOrgIds(user, moduleId);
    if (allowed === null) return {};
    if (!options.orgFields?.length) {
      // Module rows are not org-owned (e.g. lookups/settings): scope does not narrow them.
      return {};
    }
    return {
      OR: options.orgFields.map((field) => ({ [field]: { in: allowed } })),
    };
  }

  /** Guards writes: the row's org must fall inside the caller's scope. */
  async assertOrgAllowed(user: AuthUser, moduleId: string, orgId: string | null | undefined): Promise<void> {
    if (user.isSystemAdmin) return;
    const allowed = await this.visibleOrgIds(user, moduleId);
    if (allowed === null) return;
    if (!orgId) {
      const permission = this.permissionFor(user, moduleId);
      if (permission?.dataScope === 'own') return;
      throw new ForbiddenException({
        code: 'ORG_REQUIRED',
        message: 'يجب تحديد الكيان التنظيمي ضمن نطاقك',
      });
    }
    if (!allowed.includes(orgId)) {
      throw new ForbiddenException({
        code: 'OUT_OF_SCOPE',
        message: 'الكيان التنظيمي المحدد خارج نطاق صلاحيتك',
      });
    }
  }

  private subtree(
    orgs: { id: string; parentId: string | null }[],
    rootId: string,
  ): string[] {
    const childrenByParent = new Map<string, string[]>();
    for (const org of orgs) {
      if (!org.parentId) continue;
      const list = childrenByParent.get(org.parentId) ?? [];
      list.push(org.id);
      childrenByParent.set(org.parentId, list);
    }
    const result: string[] = [];
    const stack = [rootId];
    const seen = new Set<string>();
    while (stack.length) {
      const current = stack.pop()!;
      if (seen.has(current)) continue;
      seen.add(current);
      result.push(current);
      for (const child of childrenByParent.get(current) ?? []) stack.push(child);
    }
    return result;
  }
}

function dedupe(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}
