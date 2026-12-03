import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { ScopeService } from './scope.service';
import { JwtAuthGuard, PermissionsGuard } from './guards';

@Global()
@Module({
  providers: [AuditService, ScopeService, JwtAuthGuard, PermissionsGuard],
  exports: [AuditService, ScopeService, JwtAuthGuard, PermissionsGuard],
})
export class CommonModule {}
