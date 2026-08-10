import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ManageMembershipDto {
  @ApiPropertyOptional({ description: 'Audit notes detailing the action' })
  @IsOptional()
  @IsString()
  notes?: string;
}
