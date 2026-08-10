import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsInt,
  Min,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { PackageType, PackageStatus, BookingStatus } from '../../../common/database';
import { ItineraryItemDto } from './create-package.dto';

export class UpdatePackageDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  categoryId?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  destinationId?: string;

  @ApiProperty({ required: false })
  @IsInt()
  @Min(1)
  @IsOptional()
  durationDays?: number;

  @ApiProperty({ required: false })
  @IsInt()
  @Min(0)
  @IsOptional()
  durationNights?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  departureLocation?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  arrivalLocation?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  transportation?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  accommodation?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  mealPlan?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  importantNotes?: string;

  @ApiProperty({ enum: PackageType, required: false })
  @IsEnum(PackageType)
  @IsOptional()
  packageType?: PackageType;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @ApiProperty({ required: false })
  @IsInt()
  @Min(0)
  @IsOptional()
  displayOrder?: number;

  @ApiProperty({ required: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ enum: PackageStatus, required: false })
  @IsEnum(PackageStatus)
  @IsOptional()
  status?: PackageStatus;

  @ApiProperty({ type: [ItineraryItemDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItineraryItemDto)
  @IsOptional()
  itineraries?: ItineraryItemDto[];

  @ApiProperty({ type: [String], required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  inclusions?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  exclusions?: string[];
}

export class UpsertPricingDto {
  @ApiProperty({ example: 1299.99 })
  @IsNumber()
  adultPrice!: number;

  @ApiProperty({ example: 899.99 })
  @IsNumber()
  childPrice!: number;

  @ApiProperty({ example: 0 })
  @IsNumber()
  infantPrice!: number;

  @ApiProperty({ required: false, default: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiProperty({ required: false, example: 999.99 })
  @IsNumber()
  @IsOptional()
  discountPrice?: number;

  @ApiProperty({ required: false, example: 50.00 })
  @IsNumber()
  @IsOptional()
  tax?: number;
}

export class CreateAvailabilityDto {
  @ApiProperty({ example: '2026-08-01T00:00:00Z' })
  @IsString()
  @IsNotEmpty()
  availableFrom!: string;

  @ApiProperty({ example: '2026-09-30T23:59:59Z' })
  @IsString()
  @IsNotEmpty()
  availableUntil!: string;

  @ApiProperty({ example: 30 })
  @IsInt()
  @Min(1)
  seatsAvailable!: number;

  @ApiProperty({ example: 2, required: false, default: 1 })
  @IsInt()
  @Min(1)
  @IsOptional()
  minSeats?: number;
}

export class UpdateAvailabilityDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  availableFrom?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  availableUntil?: string;

  @ApiProperty({ required: false })
  @IsInt()
  @Min(0)
  @IsOptional()
  seatsAvailable?: number;

  @ApiProperty({ required: false })
  @IsInt()
  @Min(1)
  @IsOptional()
  minSeats?: number;

  @ApiProperty({ enum: BookingStatus, required: false })
  @IsEnum(BookingStatus)
  @IsOptional()
  bookingStatus?: BookingStatus;
}

export class AddImageDto {
  @ApiProperty({ example: 'https://cdn.ragavia.com/packages/bali-sunset.jpg' })
  @IsString()
  @IsNotEmpty()
  url!: string;

  @ApiProperty({ required: false, default: false })
  @IsBoolean()
  @IsOptional()
  isCover?: boolean;

  @ApiProperty({ required: false, default: 0 })
  @IsInt()
  @IsOptional()
  order?: number;
}
