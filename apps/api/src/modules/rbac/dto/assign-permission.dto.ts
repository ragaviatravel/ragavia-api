import { IsEnum, IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RoleType } from '@ragavia/db';

export class AssignPermissionDto {
  @ApiProperty({ enum: RoleType, example: RoleType.ADMIN })
  @IsEnum(RoleType)
  roleCode!: RoleType;

  @ApiProperty({ example: 'MANAGE_USERS' })
  @IsString()
  @IsNotEmpty()
  permissionCode!: string;
}
