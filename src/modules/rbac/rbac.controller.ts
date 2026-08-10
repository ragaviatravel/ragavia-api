import { Controller, Get, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RbacService } from './rbac.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { AssignPermissionDto } from './dto/assign-permission.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '../../common/database';

@ApiTags('RBAC Config')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.SUPER_ADMIN, RoleType.ADMIN)
@Controller({ path: 'rbac', version: '1' })
export class RbacController {
  constructor(private rbacService: RbacService) {}

  @Get('roles')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retrieve list of all roles in the system with permissions' })
  async getRoles() {
    return this.rbacService.getAllRoles();
  }

  @Post('roles')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Define a new system role' })
  async createRole(@Body() dto: CreateRoleDto) {
    return this.rbacService.createRole(dto.code, dto.name, dto.description);
  }

  @Get('permissions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retrieve system permissions registry' })
  async getPermissions() {
    return this.rbacService.getAllPermissions();
  }

  @Post('permissions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new custom system permission' })
  async createPermission(@Body() dto: CreatePermissionDto) {
    return this.rbacService.createPermission(dto.code, dto.name, dto.description);
  }

  @Post('assign')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Associate a granular permission to an active role mapping' })
  async assignPermission(@Body() dto: AssignPermissionDto) {
    await this.rbacService.assignPermissionToRole(dto.roleCode, dto.permissionCode);
    return { message: 'Permission successfully mapped to role.' };
  }

  @Get('users')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retrieve list of all users with roles and profiles' })
  async getUsers() {
    return this.rbacService.getAllUsers();
  }
}
