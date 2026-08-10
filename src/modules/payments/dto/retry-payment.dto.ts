import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RetryPaymentDto {
  @ApiProperty({ description: 'UUID of the booking to retry payment for' })
  @IsNotEmpty()
  @IsUUID()
  bookingId!: string;
}
