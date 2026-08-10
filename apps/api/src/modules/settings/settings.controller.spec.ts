import { Test, TestingModule } from '@nestjs/testing';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ExecutionContext } from '@nestjs/common';

describe('SettingsController', () => {
  let controller: SettingsController;
  let serviceMock: any;

  beforeEach(async () => {
    serviceMock = {
      getAll: jest.fn().mockResolvedValue([
        { key: 'company_name', value: 'RAGAVIA Travel', category: 'GENERAL', isSecret: false }
      ]),
      updateMany: jest.fn().mockResolvedValue({ success: true }),
    };

    const mockGuard = {
      canActivate: (context: ExecutionContext) => true,
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        { provide: SettingsService, useValue: serviceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue(mockGuard)
      .overrideGuard(RolesGuard).useValue(mockGuard)
      .overrideGuard(PermissionsGuard).useValue(mockGuard)
      .compile();

    controller = module.get<SettingsController>(SettingsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getSettings', () => {
    it('should query the service list', async () => {
      const res = await controller.getSettings();
      expect(res).toBeDefined();
      expect(serviceMock.getAll).toHaveBeenCalled();
    });
  });

  describe('updateSettings', () => {
    it('should save settings and pass audit parameters', async () => {
      const mockReq = { ip: '127.0.0.1', socket: {} } as any;
      const res = await controller.updateSettings(
        { company_name: 'New Name' },
        'user-uuid-123',
        mockReq
      );
      expect(res.success).toBe(true);
      expect(serviceMock.updateMany).toHaveBeenCalledWith(
        { company_name: 'New Name' },
        'user-uuid-123',
        '127.0.0.1'
      );
    });
  });
});
