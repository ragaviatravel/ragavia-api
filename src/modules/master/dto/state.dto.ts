import { IsString, IsNotEmpty, IsUUID, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const STATUS_VALUES = ['ACTIVE', 'INACTIVE'];

export class CreateStateDto {
  @ApiProperty({ example: 'Phuket' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'uuid-of-country' })
  @IsUUID()
  @IsNotEmpty()
  countryId!: string;

  @ApiProperty({ example: '/uploads/states/phuket/cover.jpg', required: false })
  @IsString()
  @IsOptional()
  coverImage?: string;

  @ApiProperty({ example: 'ACTIVE', required: false, default: 'ACTIVE', enum: STATUS_VALUES })
  @IsString()
  @IsIn(STATUS_VALUES)
  @IsOptional()
  status?: string;

  @ApiProperty({ example: true, required: false, default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateStateDto {
  @ApiProperty({ example: 'Phuket Province', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'uuid-of-country', required: false })
  @IsUUID()
  @IsOptional()
  countryId?: string;

  @ApiProperty({ example: '/uploads/states/phuket/cover.jpg', required: false })
  @IsString()
  @IsOptional()
  coverImage?: string;

  @ApiProperty({ example: 'INACTIVE', required: false, enum: STATUS_VALUES })
  @IsString()
  @IsIn(STATUS_VALUES)
  @IsOptional()
  status?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
