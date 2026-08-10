import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class BackupsService {
  private readonly backupDir: string;

  // Ordered lists to prevent foreign-key constraints
  private readonly insertOrder = [
    'role', 'permission', 'rolePermission', 'user', 'userRole', 'systemSetting',
    'category', 'country', 'state', 'city', 'destination', 'package', 'packagePricing',
    'packageItinerary', 'packageInclusion', 'packageExclusion', 'packageGallery', 'packageAvailability',
    'booking', 'bookingPrice', 'bookingTraveller', 'bookingHistory', 'paymentTransaction',
    'paymentLog', 'paymentWebhook', 'membership', 'membershipHistory', 'qrScanLog',
    'merchantRedemption', 'merchantCommission', 'agentCommission', 'commissionSettlement',
    'agentActivityLog', 'auditLog'
  ];

  private readonly deleteOrder = [
    'auditLog', 'agentActivityLog', 'commissionSettlement', 'agentCommission', 'merchantCommission',
    'merchantRedemption', 'qrScanLog', 'membershipHistory', 'membership', 'paymentLog',
    'paymentTransaction', 'bookingHistory', 'bookingTraveller', 'bookingPrice', 'booking',
    'packageAvailability', 'packageGallery', 'packageExclusion', 'packageInclusion', 'packageItinerary',
    'packagePricing', 'package', 'destination', 'city', 'state', 'country', 'category',
    'systemSetting', 'userRole', 'user', 'rolePermission', 'permission', 'role'
  ];

  constructor(private prisma: PrismaService) {
    // Create local backup storage folder
    this.backupDir = path.resolve(process.cwd(), 'backups');
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
  }

  /**
   * Triggers a manual database backup.
   */
  async createBackup(type: 'DATABASE' | 'CONFIG') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${type.toLowerCase()}_backup_${timestamp}.json`;
    const filePath = path.join(this.backupDir, filename);

    // Initial log entry
    const log = await this.prisma.client.backupLog.create({
      data: {
        filename,
        backupType: type,
        sizeBytes: BigInt(0),
        status: 'RUNNING',
      },
    });

    try {
      const dump: Record<string, any> = {};

      if (type === 'DATABASE') {
        // Fetch all tables
        for (const model of this.insertOrder) {
          const clientModel = (this.prisma.client as any)[model];
          if (clientModel) {
            dump[model] = await clientModel.findMany();
          }
        }
      } else {
        // Config only
        dump['systemSetting'] = await this.prisma.client.systemSetting.findMany();
      }

      const content = JSON.stringify(dump, null, 2);
      fs.writeFileSync(filePath, content, 'utf8');

      const stats = fs.statSync(filePath);

      // Update log to SUCCESS
      await this.prisma.client.backupLog.update({
        where: { id: log.id },
        data: {
          sizeBytes: BigInt(stats.size),
          status: 'SUCCESS',
        },
      });

      return { id: log.id, filename, sizeBytes: stats.size, status: 'SUCCESS' };
    } catch (err: any) {
      await this.prisma.client.backupLog.update({
        where: { id: log.id },
        data: {
          status: 'FAILED',
          error: err.message || 'Unknown backup error',
        },
      });
      throw err;
    }
  }

  /**
   * Returns backup logs history list.
   */
  async getBackupHistory() {
    const list = await this.prisma.client.backupLog.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return list.map(item => ({
      id: item.id,
      filename: item.filename,
      backupType: item.backupType,
      sizeBytes: Number(item.sizeBytes),
      status: item.status,
      error: item.error,
      createdAt: item.createdAt,
    }));
  }

  /**
   * Retrieves single file content for download.
   */
  getBackupFile(filename: string) {
    const filePath = path.join(this.backupDir, filename);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Backup file ${filename} not found`);
    }
    return filePath;
  }

  /**
   * Restores a database snapshot from a backup log file.
   */
  async restoreBackup(id: string, userId: string, ipAddress?: string) {
    const log = await this.prisma.client.backupLog.findUnique({
      where: { id },
    });

    if (!log || log.status !== 'SUCCESS') {
      throw new NotFoundException('Valid backup record not found');
    }

    const filePath = path.join(this.backupDir, log.filename);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Backup file ${log.filename} is missing on disk`);
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const dump = JSON.parse(content);

    // Apply database changes inside a transaction
    await this.prisma.client.$transaction(async tx => {
      // 1. Truncate tables in dependency deletion order
      for (const model of this.deleteOrder) {
        const clientModel = (tx as any)[model];
        if (clientModel && dump[model]) {
          await clientModel.deleteMany();
        }
      }

      // 2. Populate tables in dependency insert order
      for (const model of this.insertOrder) {
        const clientModel = (tx as any)[model];
        const dataRows = dump[model];
        if (clientModel && dataRows && dataRows.length > 0) {
          // Re-insert exact primary keys
          await clientModel.createMany({
            data: dataRows,
          });
        }
      }

      // 3. Log restore event to audit table
      await tx.auditLog.create({
        data: {
          userId,
          action: 'RESTORE_BACKUP',
          details: `Restored database using backup file: ${log.filename}`,
          ipAddress: ipAddress || 'SYSTEM',
        },
      });
    }, {
      timeout: 30000, // 30s timeout for large restores
    });

    return { success: true, message: 'Database successfully restored' };
  }
}
