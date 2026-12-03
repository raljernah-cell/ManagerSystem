import { Body, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Ctx, RequestContext } from './auth-context';
import { CrudService, ListQuery } from './crud.service';

/**
 * Every domain module inherits the same scoped, audited, field-filtered
 * endpoints. Subclasses only set the controller path and RBAC module id.
 */
export abstract class BaseCrudController {
  protected constructor(protected readonly service: CrudService) {}

  @Get()
  list(@Ctx() ctx: RequestContext, @Query() query: ListQuery) {
    return this.service.list(ctx, query);
  }

  @Get(':id')
  getOne(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.service.getOne(ctx, id);
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body() body: Record<string, unknown>) {
    return this.service.create(ctx, body);
  }

  @Patch(':id')
  update(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.service.update(ctx, id, body);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.service.remove(ctx, id);
  }
}
