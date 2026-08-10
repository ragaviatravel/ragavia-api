import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '../../common/database';

@ApiTags('System Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Public health status verification for DevOps container checks' })
  async getPublicHealth() {
    const metrics = await this.healthService.getHealthMetrics();
    const isUp = metrics.database.status === 'UP' && metrics.redis.status === 'UP';
    return {
      status: isUp ? 'UP' : 'DOWN',
      timestamp: new Date().toISOString(),
      database: metrics.database.status,
      redis: metrics.redis.status,
    };
  }

  @Get('admin')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
  @ApiOperation({ summary: 'Detailed system metrics and hardware diagnostics (Admin only)' })
  async getAdminHealth() {
    return this.healthService.getHealthMetrics();
  }
}
