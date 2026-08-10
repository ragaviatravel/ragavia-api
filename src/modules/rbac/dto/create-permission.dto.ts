import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePermissionDto {
  @ApiProperty({ example: 'MANAGE_USERS' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({ example: 'Manage Users' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'Grants ability to modify system users', required: false })
  @IsString()
  @IsOptional()
  description?: string;
}
