import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  IsArray,
  ValidateNested,
  IsDateString,
  IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BookingTravellerDto } from '../../booking/dto/create-booking.dto';

export class CreateAgentBookingDto {
  @ApiProperty({ description: 'UUID of the agent customer' })
  @IsNotEmpty()
  @IsUUID()
  customerId!: string;

  @ApiProperty({ description: 'UUID of the package' })
  @IsNotEmpty()
  @IsUUID()
  packageId!: string;

  @ApiProperty({ description: 'ISO travel date string (YYYY-MM-DD)' })
  @IsDateString()
  @IsNotEmpty()
  travelDate!: string;

  @ApiProperty({ default: 1 })
  @IsInt()
  @Min(1)
  adultCount!: number;

  @ApiProperty({ default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  childCount: number = 0;

  @ApiProperty({ default: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  infantCount: number = 0;

  @ApiPropertyOptional({ description: 'Booking notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [BookingTravellerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BookingTravellerDto)
  travellers!: BookingTravellerDto[];
}
