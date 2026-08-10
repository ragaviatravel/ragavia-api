import { IsString, IsNotEmpty, IsOptional, IsInt, Min, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreateCountryDto {
  @ApiProperty({ example: 'United States' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'US' })
  @IsString()
  @IsNotEmpty()
  code!: string;
}

export class CreateCityDto {
  @ApiProperty({ example: 'New York' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'NY', required: false })
  @IsString()
  @IsOptional()
  stateRegion?: string;

  @ApiProperty({ example: 'country-uuid' })
  @IsUUID()
  @IsNotEmpty()
  countryId!: string;
}

export class CreateDestinationDto {
  @ApiProperty({ example: 'Grand Canyon National Park' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: 'A magnificent natural wonder in Arizona', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'country-uuid' })
  @IsUUID()
  @IsNotEmpty()
  countryId!: string;

  @ApiProperty({ example: 'city-uuid', required: false })
  @IsUUID()
  @IsOptional()
  cityId?: string;
}

export class UpdateDestinationDto {
  @ApiProperty({ example: 'Grand Canyon National Park', required: false })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({ example: 'A magnificent natural wonder in Arizona', required: false })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'country-uuid', required: false })
  @IsUUID()
  @IsOptional()
  countryId?: string;

  @ApiProperty({ example: 'city-uuid', required: false })
  @IsUUID()
  @IsOptional()
  cityId?: string;
}

export class DestinationQueryDto {
  @ApiProperty({ example: 1, required: false })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ example: 10, required: false })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 10;

  @ApiProperty({ example: 'Canyon', required: false })
  @IsString()
  @IsOptional()
  q?: string;

  @ApiProperty({ example: 'country-uuid', required: false })
  @IsUUID()
  @IsOptional()
  countryId?: string;

  @ApiProperty({ example: 'city-uuid', required: false })
  @IsUUID()
  @IsOptional()
  cityId?: string;
}
