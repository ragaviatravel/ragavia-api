import { Controller, Get, Put, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '../../common/database';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { Request } from 'express';

@ApiTags('Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'settings', version: '1' })
export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  @Get()
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
  @ApiOperation({ summary: 'Get all system settings (sensitive fields are masked)' })
  async getSettings() {
    return this.settingsService.getAll();
  }

  @Put()
  @Roles(RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update system settings (SUPER_ADMIN only)' })
  async updateSettings(
    @Body() settings: Record<string, string>,
    @CurrentUser('userId') userId: string,
    @Req() req: Request
  ) {
    const ip = req.ip || req.socket.remoteAddress;
    await this.settingsService.updateMany(settings, userId, ip);
    return { success: true, message: 'System settings updated successfully' };
  }
}
