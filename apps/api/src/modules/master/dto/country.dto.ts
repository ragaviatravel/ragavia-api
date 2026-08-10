import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const STATUS_VALUES = ['ACTIVE', 'INACTIVE'];

export class CreateCountryDto {
  @ApiProperty({ example: 'Thailand' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'TH', required: false, description: 'Optional country code' })
  @IsString()
  @IsOptional()
  code?: string;

  @ApiProperty({ example: '/uploads/countries/thailand/cover.jpg', required: false })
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

export class UpdateCountryDto {
  @ApiProperty({ example: 'Thailand Kingdom', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'TH', required: false })
  @IsString()
  @IsOptional()
  code?: string;

  @ApiProperty({ example: '/uploads/countries/thailand/cover.jpg', required: false })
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
