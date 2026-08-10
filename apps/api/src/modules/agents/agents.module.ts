import { Module, forwardRef } from '@nestjs/common';
import { AgentsController } from './agents.controller';
import { AgentsService } from './agents.service';
import { AgentRepository } from './repositories/agent.repository';
import { BookingModule } from '../booking/booking.module';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [
    DatabaseModule,
    forwardRef(() => BookingModule),
  ],
  controllers: [AgentsController],
  providers: [
    AgentsService,
    AgentRepository,
  ],
  exports: [AgentsService],
})
export class AgentsModule {}
