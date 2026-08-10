import { IsEmail, IsString, MinLength, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { RoleType } from '../../../common/database';

export class RegisterDto {
  @ApiProperty({ example: 'customer@ragavia.com', description: 'User email address' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'SecurePassword123!', description: 'Minimum 8 character secure password' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ enum: RoleType, example: RoleType.CUSTOMER, description: 'Type of user registration' })
  @IsEnum(RoleType)
  role!: RoleType;

  // Optional Customer specific details
  @ApiProperty({ required: false, example: '+1234567890' })
  @IsString()
  @IsOptional()
  phoneNumber?: string;

  // Optional Merchant specific details
  @ApiProperty({ required: false, example: 'Ragavia Beach Resort' })
  @IsString()
  @IsOptional()
  businessName?: string;

  @ApiProperty({ required: false, example: 'HOTEL' })
  @IsString()
  @IsOptional()
  merchantType?: string;

  // Optional B2B specific details
  @ApiProperty({ required: false, example: 'Global Travel Dist Inc.' })
  @IsString()
  @IsOptional()
  companyName?: string;
}
