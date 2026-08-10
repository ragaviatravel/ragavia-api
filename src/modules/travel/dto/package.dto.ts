import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsInt, Min, IsUUID, IsEnum, IsArray, ValidateNested, IsNumber, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { PackageType, PackageStatus, BookingStatus } from '../../../common/types';

export class PackagePricingDto {
  @ApiProperty({ example: 499.99 })
  @IsNumber()
  @Min(0)
  adultPrice!: number;

  @ApiProperty({ example: 299.99 })
  @IsNumber()
  @Min(0)
  childPrice!: number;

  @ApiProperty({ example: 99.99 })
  @IsNumber()
  @Min(0)
  infantPrice!: number;

  @ApiProperty({ example: 'USD' })
  @IsString()
  @IsNotEmpty()
  currency!: string;

  @ApiProperty({ example: 399.99, required: false })
  @IsNumber()
  @Min(0)
  @IsOptional()
  offerPrice?: number;
}

export class PackageAvailabilityDto {
  @ApiProperty({ example: 'availability-uuid-optional', required: false })
  @IsUUID()
  @IsOptional()
  id?: string;

  @ApiProperty({ example: '2026-10-01T00:00:00.000Z' })
  @IsDateString()
  availableFrom!: string;

  @ApiProperty({ example: '2026-10-10T00:00:00.000Z' })
  @IsDateString()
  availableUntil!: string;

  @ApiProperty({ example: 20 })
  @IsInt()
  @Min(0)
  seatsAvailable!: number;

  @ApiProperty({ enum: BookingStatus, example: BookingStatus.OPEN })
  @IsEnum(BookingStatus)
  bookingStatus!: BookingStatus;
}

export class PackageImageDto {
  @ApiProperty({ example: 'image-uuid-optional', required: false })
  @IsUUID()
  @IsOptional()
  id?: string;

  @ApiProperty({ example: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e' })
  @IsString()
  @IsNotEmpty()
  url!: string;

  @ApiProperty({ example: false })
  @IsBoolean()
  isCover!: boolean;

  @ApiProperty({ example: 0 })
  @IsInt()
  @Min(0)
  order!: number;
}

export class CreatePackageDto {
  @ApiProperty({ example: 'Hawaiian Island Gateway' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'PKG-HAW-001' })
  @IsString()
  @IsNotEmpty()
  code!: string;

  @ApiProperty({ example: 'category-uuid' })
  @IsUUID()
  @IsNotEmpty()
  categoryId!: string;

  @ApiProperty({ example: 'destination-uuid' })
  @IsUUID()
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

  @ApiProperty({ example: 'Explore the sandy beaches of Hawaii.' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ example: 'Beautiful sunrise; Volcano hike; Snorkeling', required: false })
  @IsString()
  @IsOptional()
  highlights?: string;

  @ApiProperty({ example: 'Hotel accommodation; Breakfast; Tour guide', required: false })
  @IsString()
  @IsOptional()
  inclusions?: string;

  @ApiProperty({ example: 'Flight tickets; Personal expenses; Dinner', required: false })
  @IsString()
  @IsOptional()
  exclusions?: string;

  @ApiProperty({ example: 'Strict cancellation rules apply.', required: false })
  @IsString()
  @IsOptional()
  termsAndConditions?: string;

  @ApiProperty({ example: 'Cancel up to 7 days before.', required: false })
  @IsString()
  @IsOptional()
  cancellationPolicy?: string;

  @ApiProperty({ enum: PackageType, example: PackageType.OWN })
  @IsEnum(PackageType)
  packageType!: PackageType;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ enum: PackageStatus, example: PackageStatus.DRAFT })
  @IsEnum(PackageStatus)
  status!: PackageStatus;

  @ApiProperty({ type: PackagePricingDto })
  @ValidateNested()
  @Type(() => PackagePricingDto)
  pricing!: PackagePricingDto;

  @ApiProperty({ type: [PackageAvailabilityDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageAvailabilityDto)
  availability!: PackageAvailabilityDto[];

  @ApiProperty({ type: [PackageImageDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageImageDto)
  images!: PackageImageDto[];
}

export class UpdatePackageDto {
  @ApiProperty({ example: 'Hawaiian Island Gateway', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'PKG-HAW-001', required: false })
  @IsString()
  @IsOptional()
  code?: string;

  @ApiProperty({ example: 'category-uuid', required: false })
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiProperty({ example: 'destination-uuid', required: false })
  @IsUUID()
  @IsOptional()
  destinationId?: string;

  @ApiProperty({ example: 5, required: false })
  @IsInt()
  @Min(1)
  @IsOptional()
  durationDays?: number;

  @ApiProperty({ example: 4, required: false })
  @IsInt()
  @Min(0)
  @IsOptional()
  durationNights?: number;

  @ApiProperty({ example: 'Explore the sandy beaches of Hawaii.', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'Beautiful sunrise; Volcano hike; Snorkeling', required: false })
  @IsString()
  @IsOptional()
  highlights?: string;

  @ApiProperty({ example: 'Hotel accommodation; Breakfast; Tour guide', required: false })
  @IsString()
  @IsOptional()
  inclusions?: string;

  @ApiProperty({ example: 'Flight tickets; Personal expenses; Dinner', required: false })
  @IsString()
  @IsOptional()
  exclusions?: string;

  @ApiProperty({ example: 'Strict cancellation rules apply.', required: false })
  @IsString()
  @IsOptional()
  termsAndConditions?: string;

  @ApiProperty({ example: 'Cancel up to 7 days before.', required: false })
  @IsString()
  @IsOptional()
  cancellationPolicy?: string;

  @ApiProperty({ enum: PackageType, required: false })
  @IsEnum(PackageType)
  @IsOptional()
  packageType?: PackageType;

  @ApiProperty({ example: false, required: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ enum: PackageStatus, required: false })
  @IsEnum(PackageStatus)
  @IsOptional()
  status?: PackageStatus;

  @ApiProperty({ type: PackagePricingDto, required: false })
  @ValidateNested()
  @Type(() => PackagePricingDto)
  @IsOptional()
  pricing?: PackagePricingDto;

  @ApiProperty({ type: [PackageAvailabilityDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageAvailabilityDto)
  @IsOptional()
  availability?: PackageAvailabilityDto[];

  @ApiProperty({ type: [PackageImageDto], required: false })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageImageDto)
  @IsOptional()
  images?: PackageImageDto[];
}

export class PackageQueryDto {
  @ApiProperty({ example: 1, required: false })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ example: 10, required: false })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 10;

  @ApiProperty({ example: 'Hawaiian', required: false })
  @IsString()
  @IsOptional()
  q?: string;

  @ApiProperty({ example: 'category-uuid', required: false })
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiProperty({ example: 'destination-uuid', required: false })
  @IsUUID()
  @IsOptional()
  destinationId?: string;

  @ApiProperty({ enum: PackageStatus, required: false })
  @IsEnum(PackageStatus)
  @IsOptional()
  status?: PackageStatus;

  @ApiProperty({ example: 'true', required: false })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  isFeatured?: boolean;

  @ApiProperty({ enum: PackageType, required: false })
  @IsEnum(PackageType)
  @IsOptional()
  type?: PackageType;

  @ApiProperty({ example: 'createdAt', required: false })
  @IsString()
  @IsOptional()
  sortField?: string = 'createdAt';

  @ApiProperty({ example: 'desc', required: false })
  @IsString()
  @IsOptional()
  sortOrder?: 'asc' | 'desc' = 'desc';
}
