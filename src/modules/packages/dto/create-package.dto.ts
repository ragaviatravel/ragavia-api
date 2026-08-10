import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsInt,
  Min,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { PackageType, PackageStatus } from '../../../common/database';

export class ItineraryItemDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  day!: number;

  @ApiProperty({ example: 'Arrival and City Tour' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ example: 'Arrive at airport, check-in to resort, and start sightseeing...' })
  @IsString()
  @IsNotEmpty()
  description!: string;
}

export class CreatePackageDto {
  @ApiProperty({ example: 'Bali Paradise Escape' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'PKG-BALI-001' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({ example: 'uuid-of-category' })
  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @ApiProperty({ example: 'uuid-of-destination' })
  @IsString()
  @IsNotEmpty()
  destinationId!: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  durationDays!: number;

  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(0)
  durationNights!: number;

  @ApiProperty({ example: 'Experience the paradise island of Bali with premium stays...' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ required: false, example: 'Denpasar International Airport' })
  @IsString()
  @IsOptional()
  departureLocation?: string;

  @ApiProperty({ required: false, example: 'Denpasar International Airport' })
  @IsString()
  @IsOptional()
  arrivalLocation?: string;

  @ApiProperty({ required: false, example: 'Private AC Coach' })
  @IsString()
  @IsOptional()
  transportation?: string;

  @ApiProperty({ required: false, example: '5-Star Beach Resort' })
  @IsString()
  @IsOptional()
  accommodation?: string;

  @ApiProperty({ required: false, example: 'Breakfast & Dinner Included' })
  @IsString()
  @IsOptional()
  mealPlan?: string;

  @ApiProperty({ required: false, example: 'Pack light, bring sunscreen, etc.' })
  @IsString()
  @IsOptional()
  importantNotes?: string;

  @ApiProperty({ enum: PackageType, required: false, default: PackageType.OWN })
  @IsEnum(PackageType)
  @IsOptional()
  packageType?: PackageType;

  @ApiProperty({ required: false, default: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @ApiProperty({ required: false, default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  displayOrder?: number;

  @ApiProperty({ enum: PackageStatus, required: false, default: PackageStatus.DRAFT })
  @IsEnum(PackageStatus)
  @IsOptional()
  status?: PackageStatus;

  // Relational updates nested under wizard creation
  @ApiProperty({ type: [ItineraryItemDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItineraryItemDto)
  @IsOptional()
  itineraries?: ItineraryItemDto[];

  @ApiProperty({ type: [String], required: false, example: ['Resort Stay', 'Daily Tours', 'Transfers'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  inclusions?: string[];

  @ApiProperty({ type: [String], required: false, example: ['Flight tickets', 'Personal expenses'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  exclusions?: string[];
}
