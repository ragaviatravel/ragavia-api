import { Test, TestingModule } from '@nestjs/testing';
import { SettingsService } from './settings.service';
import { PrismaService } from '../database/prisma.service';

describe('SettingsService', () => {
  let service: SettingsService;
  let prismaMock: any;

  beforeEach(async () => {
    prismaMock = {
      client: {
        systemSetting: {
          findMany: jest.fn().mockResolvedValue([
            { id: '1', key: 'company_name', value: 'RAGAVIA Travel', isSecret: false, category: 'GENERAL' },
            { id: '2', key: 'smtp_pass', value: 'secret-pass', isSecret: true, category: 'EMAIL' },
          ]),
          findUnique: jest.fn(),
          update: jest.fn(),
        },
        auditLog: {
          create: jest.fn(),
        },
      },
      $transaction: jest.fn((callback) => callback(prismaMock.client)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<SettingsService>(SettingsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAll', () => {
    it('should return all settings and mask secret fields', async () => {
      const results = await service.getAll();
      expect(results).toHaveLength(2);
      
      const companySetting = results.find((r: any) => r.key === 'company_name');
      const passSetting = results.find((r: any) => r.key === 'smtp_pass');

      expect(companySetting?.value).toBe('RAGAVIA Travel');
      expect(passSetting?.value).toBe('******'); // Verify masked
    });
  });

  describe('getValue', () => {
    it('should return the raw configuration value', async () => {
      prismaMock.client.systemSetting.findUnique.mockResolvedValue({
        key: 'company_name',
        value: 'RAGAVIA Travel',
      });

      const val = await service.getValue('company_name');
      expect(val).toBe('RAGAVIA Travel');
    });
  });
});
