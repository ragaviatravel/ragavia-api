import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentRepository } from './repositories/payment.repository';
import { BookingRepository } from '../booking/repositories/booking.repository';
import { BaliBankGatewayService } from './services/balibank-gateway.service';
import { EmailService } from './services/email.service';
import { DatabaseModule } from '../database/database.module';
import { MembershipsModule } from '../memberships/memberships.module';
import { AgentsModule } from '../agents/agents.module';

@Module({
  imports: [DatabaseModule, MembershipsModule, AgentsModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PaymentRepository,
    BookingRepository,
    BaliBankGatewayService,
    EmailService,
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
