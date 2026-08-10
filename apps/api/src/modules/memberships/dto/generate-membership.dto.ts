import { IsNotEmpty, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GenerateMembershipDto {
  @ApiProperty({ description: 'UUID of the booking to generate a membership for' })
  @IsNotEmpty()
  @IsUUID()
  bookingId!: string;
}
