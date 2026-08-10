import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class SettingsService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  // List of initial settings with defaults
  private readonly defaultSettings = [
    { key: 'company_name', value: 'RAGAVIA Travel', category: 'GENERAL', isSecret: false },
    { key: 'company_logo', value: '', category: 'GENERAL', isSecret: false },
    { key: 'contact_email', value: 'operations@ragavia.com', category: 'GENERAL', isSecret: false },
    { key: 'contact_phone', value: '+1-555-RAGAVIA', category: 'GENERAL', isSecret: false },
    { key: 'currency', value: 'USD', category: 'GENERAL', isSecret: false },
    { key: 'timezone', value: 'UTC', category: 'GENERAL', isSecret: false },
    { key: 'date_format', value: 'YYYY-MM-DD', category: 'GENERAL', isSecret: false },
    { key: 'language', value: 'en', category: 'GENERAL', isSecret: false },
    
    { key: 'booking_auto_confirm', value: 'false', category: 'BOOKING', isSecret: false },
    { key: 'membership_duration_days', value: '365', category: 'MEMBERSHIP', isSecret: false },
    { key: 'qr_expiry_minutes', value: '15', category: 'QR', isSecret: false },

    { key: 'balibank_merchant_id', value: 'BALI-SANDBOX-001', category: 'PAYMENT', isSecret: true },
    { key: 'balibank_api_key', value: 'sandbox-key-abc123xyz', category: 'PAYMENT', isSecret: true },
    { key: 'balibank_webhook_secret', value: 'whsec_bali123', category: 'PAYMENT', isSecret: true },
    { key: 'balibank_sandbox_mode', value: 'true', category: 'PAYMENT', isSecret: false },
    { key: 'balibank_retry_limits', value: '3', category: 'PAYMENT', isSecret: false },

    { key: 'email_provider', value: 'smtp', category: 'EMAIL', isSecret: false },
    { key: 'smtp_host', value: 'smtp.mailtrap.io', category: 'EMAIL', isSecret: false },
    { key: 'smtp_port', value: '2525', category: 'EMAIL', isSecret: false },
    { key: 'smtp_user', value: 'smtp-user', category: 'EMAIL', isSecret: false },
    { key: 'smtp_pass', value: 'smtp-pass', category: 'EMAIL', isSecret: true },
    { key: 'resend_api_key', value: '', category: 'EMAIL', isSecret: true },

    { key: 'default_merchant_commission', value: '10.00', category: 'COMMISSION', isSecret: false },
    { key: 'default_agent_commission', value: '5.00', category: 'COMMISSION', isSecret: false },
  ];

  async onModuleInit() {
    // Seed settings on startup if not present
    for (const setting of this.defaultSettings) {
      const existing = await this.prisma.client.systemSetting.findUnique({
        where: { key: setting.key },
      });
      if (!existing) {
        await this.prisma.client.systemSetting.create({
          data: {
            key: setting.key,
            value: setting.value,
            category: setting.category,
            isSecret: setting.isSecret,
          },
        });
      }
    }
  }

  /**
   * Fetch all settings, masking secret values for external consumption.
   */
  async getAll() {
    const list = await this.prisma.client.systemSetting.findMany({
      orderBy: { key: 'asc' },
    });
    return list.map(item => ({
      id: item.id,
      key: item.key,
      category: item.category,
      isSecret: item.isSecret,
      value: item.isSecret ? '******' : item.value,
    }));
  }

  /**
   * Get single setting value (Internal usage only - unmasked).
   */
  async getValue(key: string, fallbackEnv?: string): Promise<string> {
    const setting = await this.prisma.client.systemSetting.findUnique({
      where: { key },
    });
    if (setting) {
      return setting.value;
    }
    // Fall back to environment variable if provided
    if (fallbackEnv && process.env[fallbackEnv]) {
      return process.env[fallbackEnv]!;
    }
    return '';
  }

  /**
   * Update settings and write audit logs.
   */
  async updateMany(settings: Record<string, string>, userId: string, ipAddress?: string) {
    return this.prisma.client.$transaction(async tx => {
      for (const [key, value] of Object.entries(settings)) {
        // Skip masked values sent back from client
        if (value === '******') continue;

        const existing = await tx.systemSetting.findUnique({
          where: { key },
        });

        if (existing) {
          await tx.systemSetting.update({
            where: { key },
            data: { value },
          });

          // Log settings change to Audit Log
          await tx.auditLog.create({
            data: {
              userId,
              action: 'SETTINGS_CHANGE',
              details: `Updated setting: ${key}`,
              ipAddress: ipAddress || 'SYSTEM',
            },
          });
        }
      }
    });
  }
}
