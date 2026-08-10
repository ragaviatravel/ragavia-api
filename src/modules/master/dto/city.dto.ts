import { IsString, IsNotEmpty, IsUUID, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const STATUS_VALUES = ['ACTIVE', 'INACTIVE'];

export class CreateCityDto {
  @ApiProperty({ example: 'Patong' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'uuid-of-country' })
  @IsUUID()
  @IsNotEmpty()
  countryId!: string;

  @ApiProperty({ example: 'uuid-of-state' })
  @IsUUID()
  @IsNotEmpty()
  stateId!: string;

  @ApiProperty({ example: '/uploads/cities/patong/cover.jpg', required: false })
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

export class UpdateCityDto {
  @ApiProperty({ example: 'Patong Beach City', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'uuid-of-country', required: false })
  @IsUUID()
  @IsOptional()
  countryId?: string;

  @ApiProperty({ example: 'uuid-of-state', required: false })
  @IsUUID()
  @IsOptional()
  stateId?: string;

  @ApiProperty({ example: '/uploads/cities/patong/cover.jpg', required: false })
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
