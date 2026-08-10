import { IsNotEmpty, IsUUID, IsNumber, IsString, IsEnum, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum DiscountType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED_AMOUNT = 'FIXED_AMOUNT',
}

export class RedeemMembershipDto {
  @ApiProperty({ description: 'UUID of the membership pass to redeem benefits for' })
  @IsNotEmpty()
  @IsUUID()
  membershipId!: string;

  @ApiProperty({ description: 'Gross bill total amount before discounts' })
  @IsNotEmpty()
  @IsNumber()
  @Min(0.01)
  billAmount!: number;

  @ApiProperty({ description: 'Type of discount to apply (PERCENTAGE or FIXED_AMOUNT)', enum: DiscountType })
  @IsNotEmpty()
  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @ApiProperty({ description: 'Discount percentage rate or flat price deduction' })
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  discountValue!: number;

  @ApiPropertyOptional({ description: 'Optional redemption audit notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}
