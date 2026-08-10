import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Role, RoleType, Permission, RolePermission } from '../../../common/database';

@Injectable()
export class RoleRepository {
  constructor(private prisma: PrismaService) {}

  async findAllRoles(): Promise<Role[]> {
    return this.prisma.client.role.findMany({
      where: { deletedAt: null },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  }

  async findRoleByCode(code: RoleType): Promise<(Role & { permissions: { permission: Permission }[] }) | null> {
    return this.prisma.client.role.findUnique({
      where: { code },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  }

  async createRole(code: RoleType, name: string, description?: string): Promise<Role> {
    return this.prisma.client.role.create({
      data: {
        code,
        name,
        description,
      },
    });
  }

  async createPermission(code: string, name: string, description?: string): Promise<Permission> {
    return this.prisma.client.permission.upsert({
      where: { code },
      update: { name, description },
      create: { code, name, description },
    });
  }

  async linkPermissionToRole(roleId: string, permissionId: string): Promise<RolePermission> {
    return this.prisma.client.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId,
          permissionId,
        },
      },
      update: {},
      create: {
        roleId,
        permissionId,
      },
    });
  }

  async findAllPermissions(): Promise<Permission[]> {
    return this.prisma.client.permission.findMany({
      where: { deletedAt: null },
    });
  }

  async findAllUsers() {
    return this.prisma.client.user.findMany({
      where: { deletedAt: null },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
        customerProfile: true,
        merchantProfile: true,
        b2bProfile: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
