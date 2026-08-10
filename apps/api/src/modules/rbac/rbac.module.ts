import { Module, forwardRef } from '@nestjs/common';
import { RbacController } from './rbac.controller';
import { RbacService } from './rbac.service';
import { RoleRepository } from './repositories/role.repository';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [RbacController],
  providers: [RbacService, RoleRepository],
  exports: [RbacService, RoleRepository],
})
export class RbacModule {}
