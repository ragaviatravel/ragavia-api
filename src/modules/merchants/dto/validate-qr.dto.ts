import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateQrDto {
  @ApiProperty({ description: 'Secure QR payload string scanned from the membership pass' })
  @IsNotEmpty()
  @IsString()
  qrPayload!: string;
}
