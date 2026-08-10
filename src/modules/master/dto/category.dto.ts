import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const STATUS_VALUES = ['ACTIVE', 'INACTIVE'];

export class CreateCategoryDto {
  @ApiProperty({ example: 'Adventure Trips' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'Exciting outdoor activities, trekking, and nature trails.', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'compass', required: false })
  @IsString()
  @IsOptional()
  icon?: string;

  @ApiProperty({ example: '/uploads/categories/adventure/cover.jpg', required: false })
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

export class UpdateCategoryDto {
  @ApiProperty({ example: 'Adventure Sports', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'Updated category description.', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'shield', required: false })
  @IsString()
  @IsOptional()
  icon?: string;

  @ApiProperty({ example: '/uploads/categories/adventure/cover.jpg', required: false })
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
