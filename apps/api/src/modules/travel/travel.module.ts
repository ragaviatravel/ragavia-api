import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';

// Controllers
import { CategoriesController } from './controllers/categories.controller';
import { DestinationsController } from './controllers/destinations.controller';
import { PackagesController } from './controllers/packages.controller';

// Services
import { CategoriesService } from './services/categories.service';
import { DestinationsService } from './services/destinations.service';
import { PackagesService } from './services/packages.service';

// Repositories
import { CategoryRepository } from './repositories/category.repository';
import { DestinationRepository } from './repositories/destination.repository';
import { PackageRepository } from './repositories/package.repository';

@Module({
  imports: [DatabaseModule],
  controllers: [CategoriesController, DestinationsController, PackagesController],
  providers: [
    CategoriesService,
    DestinationsService,
    PackagesService,
    CategoryRepository,
    DestinationRepository,
    PackageRepository,
  ],
  exports: [CategoriesService, DestinationsService, PackagesService],
})
export class TravelModule {}
