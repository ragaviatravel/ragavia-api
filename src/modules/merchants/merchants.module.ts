import { Module } from '@nestjs/common';
import { MerchantsController } from './merchants.controller';
import { MerchantsService } from './merchants.service';
import { MerchantRepository } from './repositories/merchant.repository';
import { MembershipsModule } from '../memberships/memberships.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [
    DatabaseModule,
    MembershipsModule,
  ],
  controllers: [MerchantsController],
  providers: [
    MerchantsService,
    MerchantRepository,
  ],
  exports: [MerchantsService],
})
export class MerchantsModule {}
