import { Controller, Get, Post, Param, Body, UseGuards, Res, Req, StreamableFile } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BackupsService } from './backups.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '../../common/database';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { Request, Response } from 'express';
import * as fs from 'fs';

@ApiTags('Backup & Restore')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'backups', version: '1' })
export class BackupsController {
  constructor(private backupsService: BackupsService) {}

  @Post()
  @Roles(RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Trigger a manual system backup (SUPER_ADMIN only)' })
  async triggerBackup(@Body('type') type: 'DATABASE' | 'CONFIG') {
    const backupType = type || 'DATABASE';
    return this.backupsService.createBackup(backupType);
  }

  @Get()
  @Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
  @ApiOperation({ summary: 'Get backup log history' })
  async getHistory() {
    return this.backupsService.getBackupHistory();
  }

  @Get(':filename/download')
  @Roles(RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Download backup snapshot file (SUPER_ADMIN only)' })
  async downloadFile(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) res: Response
  ) {
    const filePath = this.backupsService.getBackupFile(filename);
    const fileStream = fs.createReadStream(filePath);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return new StreamableFile(fileStream);
  }

  @Post(':id/restore')
  @Roles(RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Restore database state from a backup file (SUPER_ADMIN only)' })
  async restoreFromBackup(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string,
    @Req() req: Request
  ) {
    const ip = req.ip || req.socket.remoteAddress;
    return this.backupsService.restoreBackup(id, userId, ip);
  }
}
