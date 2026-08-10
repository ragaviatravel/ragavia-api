import { Injectable, NotFoundException } from '@nestjs/common';
import { RoleRepository } from './repositories/role.repository';
import { Role, RoleType, Permission } from '../../common/database';

@Injectable()
export class RbacService {
  constructor(private roleRepo: RoleRepository) {}

  async getAllRoles(): Promise<Role[]> {
    return this.roleRepo.findAllRoles();
  }

  async getRoleByCode(code: RoleType): Promise<Role> {
    const role = await this.roleRepo.findRoleByCode(code);
    if (!role) {
      throw new NotFoundException(`Role with code ${code} not found`);
    }
    return role;
  }

  async createRole(code: RoleType, name: string, description?: string): Promise<Role> {
    return this.roleRepo.createRole(code, name, description);
  }

  async createPermission(code: string, name: string, description?: string): Promise<Permission> {
    return this.roleRepo.createPermission(code, name, description);
  }

  async assignPermissionToRole(roleCode: RoleType, permissionCode: string): Promise<void> {
    const role = await this.roleRepo.findRoleByCode(roleCode);
    if (!role) {
      throw new NotFoundException(`Role ${roleCode} not found`);
    }

    const permissions = await this.roleRepo.findAllPermissions();
    const perm = permissions.find((p) => p.code === permissionCode);
    if (!perm) {
      throw new NotFoundException(`Permission ${permissionCode} not found`);
    }

    await this.roleRepo.linkPermissionToRole(role.id, perm.id);
  }

  async getAllPermissions(): Promise<Permission[]> {
    return this.roleRepo.findAllPermissions();
  }

  async getAllUsers() {
    return this.roleRepo.findAllUsers();
  }
}
