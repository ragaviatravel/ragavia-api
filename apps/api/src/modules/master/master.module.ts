import { Module } from '@nestjs/common';
import { MasterController } from './master.controller';
import { MasterService } from './master.service';
import { CategoryRepository } from './repositories/category.repository';
import { CountryRepository } from './repositories/country.repository';
import { StateRepository } from './repositories/state.repository';
import { CityRepository } from './repositories/city.repository';
import { DestinationRepository } from './repositories/destination.repository';

@Module({
  controllers: [MasterController],
  providers: [
    MasterService,
    CategoryRepository,
    CountryRepository,
    StateRepository,
    CityRepository,
    DestinationRepository,
  ],
  exports: [
    MasterService,
    CategoryRepository,
    CountryRepository,
    StateRepository,
    CityRepository,
    DestinationRepository,
  ],
})
export class MasterModule {}
