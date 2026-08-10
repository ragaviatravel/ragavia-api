import { Module, forwardRef } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UserRepository } from './repositories/user.repository';
import { SessionRepository } from './repositories/session.repository';
import { RbacModule } from '../rbac/rbac.module';

@Module({
  imports: [forwardRef(() => RbacModule)],
  controllers: [AuthController],
  providers: [AuthService, UserRepository, SessionRepository],
  exports: [AuthService, UserRepository, SessionRepository],
})
export class AuthModule {}
