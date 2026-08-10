import { Module } from '@nestjs/common';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';
import { MembershipRepository } from './repositories/membership.repository';
import { BookingRepository } from '../booking/repositories/booking.repository';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [MembershipsController],
  providers: [
    MembershipsService,
    MembershipRepository,
    BookingRepository,
  ],
  exports: [MembershipsService, MembershipRepository],
})
export class MembershipsModule {}
