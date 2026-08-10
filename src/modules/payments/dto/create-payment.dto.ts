import { IsNotEmpty, IsString, IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePaymentDto {
  @ApiProperty({ description: 'UUID of the booking to pay for' })
  @IsNotEmpty()
  @IsUUID()
  bookingId!: string;

  @ApiPropertyOptional({ description: 'Payment method (CARD, BANK_TRANSFER, etc.)', default: 'CARD' })
  @IsOptional()
  @IsString()
  paymentMethod?: string = 'CARD';
}
