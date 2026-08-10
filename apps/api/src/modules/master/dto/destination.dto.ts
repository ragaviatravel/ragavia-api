import { IsString, IsNotEmpty, IsUUID, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDestinationDto {
  @ApiProperty({ example: 'Patong Beach' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'patong-beach', required: false })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty({ example: 'Beautiful public white-sand beach with active nightlife.', required: false })
  @IsString()
  @IsOptional()
  shortDescription?: string;

  @ApiProperty({ example: '/uploads/destinations/patong-beach/cover.jpg', required: false })
  @IsString()
  @IsOptional()
  coverImage?: string;

  @ApiProperty({ example: 'uuid-of-country' })
  @IsUUID()
  @IsNotEmpty()
  countryId!: string;

  @ApiProperty({ example: 'uuid-of-state' })
  @IsUUID()
  @IsNotEmpty()
  stateId!: string;

  @ApiProperty({ example: 'uuid-of-city', required: false })
  @IsUUID()
  @IsOptional()
  cityId?: string;

  @ApiProperty({ example: true, required: false, default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  details?: any;
}

export class UpdateDestinationDto {
  @ApiProperty({ example: 'Patong Beach Scenic Point', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'patong-beach-scenic-point', required: false })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty({ example: 'Updated beach details and landmarks.', required: false })
  @IsString()
  @IsOptional()
  shortDescription?: string;

  @ApiProperty({ example: '/uploads/destinations/patong-beach/cover-new.jpg', required: false })
  @IsString()
  @IsOptional()
  coverImage?: string;

  @ApiProperty({ example: 'uuid-of-country', required: false })
  @IsUUID()
  @IsOptional()
  countryId?: string;

  @ApiProperty({ example: 'uuid-of-state', required: false })
  @IsUUID()
  @IsOptional()
  stateId?: string;

  @ApiProperty({ example: 'uuid-of-city', required: false })
  @IsUUID()
  @IsOptional()
  cityId?: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  details?: any;
}
