import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Ctx, RequestContext, CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { EMPLOYEE_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageModule, StorageService } from '../storage/storage.module';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Criterion {
  label: string;
  score: number;
}

function dayOf(value: Date | null | undefined): string {
  return value ? value.toISOString().slice(0, 10) : '';
}

function gradeFor(score: number): string {
  if (score >= 4.5) return 'A+';
  if (score >= 4) return 'A';
  if (score >= 3) return 'B';
  return 'C';
}

@Injectable()
export class EmployeesService extends CrudService {
  constructor(
    prisma: PrismaService,
    audit: AuditService,
    scope: ScopeService,
    private readonly storage: StorageService,
  ) {
    super(prisma, audit, scope, EMPLOYEE_CONFIG);
  }

  // ---------------------------------------------------------------------------
  // Documents
  // ---------------------------------------------------------------------------

  async listDocuments(ctx: RequestContext, employeeId: string) {
    await this.employeeFor(ctx, employeeId);
    const rows = await this.prisma.employeeDocument.findMany({
      where: { employeeId },
      include: { file: true },
      orderBy: { createdAt: 'desc' },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        fileId: row.fileId,
        name: row.documentName,
        documentType: row.documentType,
        mimeType: row.file.mimeType,
        sizeBytes: Number(row.file.sizeBytes),
        date: dayOf(row.issuedDate ?? row.createdAt),
      })),
      total: rows.length,
    };
  }

  async addDocument(ctx: RequestContext, employeeId: string, body: Record<string, unknown>) {
    const employee = await this.employeeFor(ctx, employeeId);
    const fileId = String(body.fileId ?? '').trim();
    if (!UUID_PATTERN.test(fileId)) {
      throw new BadRequestException({ code: 'INVALID_FILE_ID', message: 'معرّف الملف غير صالح', field: 'fileId' });
    }
    const file = await this.prisma.fileObject.findUnique({ where: { id: fileId } });
    if (!file) {
      throw new BadRequestException({ code: 'FILE_NOT_FOUND', message: 'الملف غير موجود', field: 'fileId' });
    }

    const issuedDate = this.optionalDate(body.issuedDate, 'issuedDate');
    const documentName = this.optionalText(body.documentName) ?? file.originalName;
    const documentType = this.optionalText(body.documentType) ?? (file.mimeType.startsWith('image/') ? 'image' : 'pdf');

    const document = await this.prisma.employeeDocument.create({
      data: {
        employeeId,
        fileId,
        documentName,
        documentType,
        ...(issuedDate ? { issuedDate } : {}),
      },
      include: { file: true },
    });

    // The attachment row is what lets anyone who can see the employee download
    // the file: `GET /files/:id` authorizes through attached records.
    const existing = await this.prisma.entityAttachment.findFirst({
      where: { fileId, entityType: 'employee', entityId: employeeId },
      select: { id: true },
    });
    if (!existing) {
      await this.prisma.entityAttachment.create({
        data: { fileId, entityType: 'employee', entityId: employeeId },
      });
    }

    await this.audit.record(ctx, {
      module: 'employees',
      action: 'UPDATE',
      entityType: 'وثيقة موظف',
      entityId: document.id,
      entityName: documentName,
      description: `إضافة وثيقة إلى ملف الموظف "${employee.fullName}"`,
      orgEntityId: employee.orgEntityId ?? ctx.user.orgId,
    });

    return {
      id: document.id,
      fileId: document.fileId,
      name: document.documentName,
      documentType: document.documentType,
      mimeType: document.file.mimeType,
      sizeBytes: Number(document.file.sizeBytes),
      date: dayOf(document.issuedDate ?? document.createdAt),
    };
  }

  async deleteDocument(ctx: RequestContext, employeeId: string, documentId: string) {
    const employee = await this.employeeFor(ctx, employeeId);
    const document = await this.notFoundIfMissing(
      this.prisma.employeeDocument.findFirst({ where: { id: documentId, employeeId } }),
      'الوثيقة',
    );

    await this.prisma.employeeDocument.delete({ where: { id: document.id } });
    await this.prisma.entityAttachment.deleteMany({
      where: { fileId: document.fileId, entityType: 'employee', entityId: employeeId },
    });
    await this.storage.discardUnreferenced(document.fileId);

    await this.audit.record(ctx, {
      module: 'employees',
      action: 'UPDATE',
      entityType: 'وثيقة موظف',
      entityId: document.id,
      entityName: document.documentName,
      description: `حذف وثيقة من ملف الموظف "${employee.fullName}"`,
      severity: 'warning',
      orgEntityId: employee.orgEntityId ?? ctx.user.orgId,
    });

    return { id: document.id, deleted: true };
  }

  // ---------------------------------------------------------------------------
  // Assessments
  // ---------------------------------------------------------------------------

  async listAssessments(ctx: RequestContext, employeeId: string) {
    await this.employeeFor(ctx, employeeId);
    const rows = await this.prisma.employeeAssessment.findMany({
      where: { employeeId },
      include: { assessedBy: { select: { fullName: true } } },
      orderBy: [{ assessmentDate: 'desc' }, { createdAt: 'desc' }],
    });
    return { items: rows.map((row) => this.toAssessment(row)), total: rows.length };
  }

  async addAssessment(ctx: RequestContext, employeeId: string, body: Record<string, unknown>) {
    const employee = await this.employeeFor(ctx, employeeId);
    const criteria = this.readCriteria(body.criteria);
    const score = this.averageScore(criteria);
    const assessmentDate = this.optionalDate(body.assessmentDate, 'assessmentDate') ?? new Date();

    const assessment = await this.prisma.employeeAssessment.create({
      data: {
        employeeId,
        assessedByUserId: ctx.user.id,
        assessmentDate,
        score,
        grade: gradeFor(score),
        criteria: criteria as unknown as object,
        comments: this.optionalText(body.comments),
      },
    });

    await this.audit.record(ctx, {
      module: 'employees',
      action: 'UPDATE',
      entityType: 'تقييم أداء',
      entityId: assessment.id,
      entityName: employee.fullName,
      description: `إضافة تقييم أداء للموظف "${employee.fullName}"`,
      orgEntityId: employee.orgEntityId ?? ctx.user.orgId,
    });

    return this.toAssessment(assessment);
  }

  async updateAssessment(
    ctx: RequestContext,
    employeeId: string,
    assessmentId: string,
    body: Record<string, unknown>,
  ) {
    const employee = await this.employeeFor(ctx, employeeId);
    const existing = await this.notFoundIfMissing(
      this.prisma.employeeAssessment.findFirst({ where: { id: assessmentId, employeeId } }),
      'التقييم',
    );

    const data: Record<string, unknown> = {};
    if ('criteria' in body) {
      const criteria = this.readCriteria(body.criteria);
      const score = this.averageScore(criteria);
      data.criteria = criteria;
      data.score = score;
      data.grade = gradeFor(score);
    }
    if ('comments' in body) data.comments = this.optionalText(body.comments);
    if ('assessmentDate' in body) {
      data.assessmentDate = this.optionalDate(body.assessmentDate, 'assessmentDate') ?? existing.assessmentDate;
    }

    const updated = await this.prisma.employeeAssessment.update({
      where: { id: existing.id },
      data,
    });

    await this.audit.record(ctx, {
      module: 'employees',
      action: 'UPDATE',
      entityType: 'تقييم أداء',
      entityId: updated.id,
      entityName: employee.fullName,
      description: `تعديل تقييم أداء الموظف "${employee.fullName}"`,
      changes: { updated: data as any },
      orgEntityId: employee.orgEntityId ?? ctx.user.orgId,
    });

    return this.toAssessment(updated);
  }

  async deleteAssessment(ctx: RequestContext, employeeId: string, assessmentId: string) {
    const employee = await this.employeeFor(ctx, employeeId);
    const assessment = await this.notFoundIfMissing(
      this.prisma.employeeAssessment.findFirst({ where: { id: assessmentId, employeeId } }),
      'التقييم',
    );
    await this.prisma.employeeAssessment.delete({ where: { id: assessment.id } });

    await this.audit.record(ctx, {
      module: 'employees',
      action: 'UPDATE',
      entityType: 'تقييم أداء',
      entityId: assessment.id,
      entityName: employee.fullName,
      description: `حذف تقييم أداء الموظف "${employee.fullName}"`,
      severity: 'warning',
      orgEntityId: employee.orgEntityId ?? ctx.user.orgId,
    });

    return { id: assessment.id, deleted: true };
  }

  // ---------------------------------------------------------------------------

  /** Throws 404/403 when the employee is outside the caller's scope. */
  private async employeeFor(ctx: RequestContext, employeeId: string): Promise<any> {
    return this.getOne(ctx, employeeId);
  }

  private toAssessment(row: {
    id: string;
    assessmentDate: Date;
    score: unknown;
    grade: string;
    criteria: unknown;
    comments: string | null;
    assessedBy?: { fullName: string } | null;
  }) {
    return {
      id: row.id,
      date: dayOf(row.assessmentDate),
      score: Number(row.score),
      grade: row.grade,
      criteria: Array.isArray(row.criteria) ? row.criteria : [],
      comments: row.comments ?? '',
      assessedBy: row.assessedBy?.fullName ?? null,
    };
  }

  private readCriteria(value: unknown): Criterion[] {
    if (!Array.isArray(value) || value.length === 0) {
      throw new BadRequestException({
        code: 'INVALID_CRITERIA',
        message: 'معايير التقييم مطلوبة (قائمة غير فارغة)',
        field: 'criteria',
      });
    }
    return value.map((item, index) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const label = String(row.label ?? '').trim();
      const score = Number(row.score);
      if (!label || !Number.isFinite(score) || score < 0 || score > 5) {
        throw new BadRequestException({
          code: 'INVALID_CRITERIA',
          message: `المعيار رقم ${index + 1} يحتاج اسماً ودرجة بين 0 و5`,
          field: 'criteria',
        });
      }
      return { label, score };
    });
  }

  private averageScore(criteria: Criterion[]): number {
    const total = criteria.reduce((sum, item) => sum + item.score, 0);
    return Math.round((total / criteria.length) * 100) / 100;
  }

  private optionalDate(value: unknown, field: string): Date | null {
    if (value === undefined || value === null || value === '') return null;
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException({ code: 'INVALID_DATE', message: 'التاريخ غير صالح', field });
    }
    return date;
  }

  private optionalText(value: unknown): string | null {
    const text = value === undefined || value === null ? '' : String(value).trim();
    return text || null;
  }

  private async notFoundIfMissing<T>(row: Promise<T | null>, label: string): Promise<T> {
    const found = await row;
    if (!found) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: `${label} غير موجودة في ملف هذا الموظف` });
    }
    return found;
  }
}

@CrudModule('employees')
@Controller('employees')
export class EmployeesController extends BaseCrudController {
  constructor(private readonly employees: EmployeesService) {
    super(employees);
  }

  @Get(':id/documents')
  listDocuments(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.employees.listDocuments(ctx, id);
  }

  @Post(':id/documents')
  addDocument(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.employees.addDocument(ctx, id, body);
  }

  @Delete(':id/documents/:documentId')
  deleteDocument(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('documentId') documentId: string,
  ) {
    return this.employees.deleteDocument(ctx, id, documentId);
  }

  @Get(':id/assessments')
  listAssessments(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.employees.listAssessments(ctx, id);
  }

  @Post(':id/assessments')
  addAssessment(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.employees.addAssessment(ctx, id, body);
  }

  @Patch(':id/assessments/:assessmentId')
  updateAssessment(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('assessmentId') assessmentId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.employees.updateAssessment(ctx, id, assessmentId, body);
  }

  @Delete(':id/assessments/:assessmentId')
  deleteAssessment(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.employees.deleteAssessment(ctx, id, assessmentId);
  }
}

@Module({
  imports: [StorageModule],
  controllers: [EmployeesController],
  providers: [EmployeesService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
