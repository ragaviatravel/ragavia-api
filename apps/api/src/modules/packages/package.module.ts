import { Module } from '@nestjs/common';
import { PublicPackageController, AdminPackageController } from './package.controller';
import { PackageService } from './package.service';
import { PackageRepository } from './repositories/package.repository';
import { CategoryRepository } from './repositories/category.repository';
import { DestinationRepository } from './repositories/destination.repository';

@Module({
  controllers: [PublicPackageController, AdminPackageController],
  providers: [
    PackageService,
    PackageRepository,
    CategoryRepository,
    DestinationRepository,
  ],
  exports: [PackageService],
})
export class PackageModule {}
