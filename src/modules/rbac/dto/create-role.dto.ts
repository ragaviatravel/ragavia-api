import { IsEnum, IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RoleType } from '../../../common/database';

export class CreateRoleDto {
  @ApiProperty({ enum: RoleType, example: RoleType.ADMIN })
  @IsEnum(RoleType)
  code!: RoleType;

  @ApiProperty({ example: 'Administrator' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'System admin with full privileges', required: false })
  @IsString()
  @IsOptional()
  description?: string;
}
