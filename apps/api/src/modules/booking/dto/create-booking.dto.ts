import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  IsArray,
  ValidateNested,
  IsEmail,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class BookingTravellerDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: '1995-04-20', description: 'ISO date string or YYYY-MM-DD' })
  @IsDateString()
  @IsNotEmpty()
  dateOfBirth!: string;

  @ApiProperty({ example: 'Male' })
  @IsString()
  @IsNotEmpty()
  gender!: string;

  @ApiProperty({ example: 'A12345678', required: false })
  @IsString()
  @IsOptional()
  passportNumber?: string;

  @ApiProperty({ example: 'US', required: false })
  @IsString()
  @IsOptional()
  nationality?: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsString()
  @IsOptional()
  contactNumber?: string;

  @ApiProperty({ example: 'johndoe@example.com', required: false })
  @IsEmail()
  @IsOptional()
  email?: string;
}

export class CreateBookingDto {
  @ApiProperty({ example: 'uuid-of-package' })
  @IsString()
  @IsNotEmpty()
  packageId!: string;

  @ApiProperty({ example: '2026-08-15T00:00:00.000Z' })
  @IsDateString()
  @IsNotEmpty()
  travelDate!: string;

  @ApiProperty({ example: 2, default: 1 })
  @IsInt()
  @Min(1)
  adultCount!: number;

  @ApiProperty({ example: 1, default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  childCount: number = 0;

  @ApiProperty({ example: 0, default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  infantCount: number = 0;

  @ApiProperty({ example: 'Requesting wheelchair assistance', required: false })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiProperty({ type: [BookingTravellerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BookingTravellerDto)
  travellers!: BookingTravellerDto[];
}
