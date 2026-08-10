import { IsNotEmpty, IsEmail, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAgentCustomerDto {
  @ApiProperty({ description: "Customer's email address (must be unique)" })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ description: "Customer's contact phone number" })
  @IsOptional()
  @IsString()
  phoneNumber?: string;
}
