import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { BookingState, PaymentStatus } from '../../../common/database';

export class UpdateBookingStatusDto {
  @ApiProperty({ enum: BookingState, example: BookingState.CONFIRMED, required: false })
  @IsEnum(BookingState)
  @IsOptional()
  status?: BookingState;

  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PAID, required: false })
  @IsEnum(PaymentStatus)
  @IsOptional()
  paymentStatus?: PaymentStatus;

  @ApiProperty({ example: 'Verified credit card invoice receipt details', required: false })
  @IsString()
  @IsOptional()
  notes?: string;
}
