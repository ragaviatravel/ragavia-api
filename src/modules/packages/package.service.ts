import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PackageRepository } from './repositories/package.repository';
import { CategoryRepository } from './repositories/category.repository';
import { DestinationRepository } from './repositories/destination.repository';
import { CreatePackageDto } from './dto/create-package.dto';
import {
  UpdatePackageDto,
  UpsertPricingDto,
  CreateAvailabilityDto,
  UpdateAvailabilityDto,
  AddImageDto,
} from './dto/update-package.dto';
import { CreateCategoryDto } from '../master/dto/category.dto';
import { CreateCountryDto } from '../master/dto/country.dto';
import { CreateCityDto } from '../master/dto/city.dto';
import { CreateDestinationDto } from '../master/dto/destination.dto';
import { PackageStatus } from '../../common/database';

@Injectable()
export class PackageService {
  constructor(
    private packageRepo: PackageRepository,
    private categoryRepo: CategoryRepository,
    private destinationRepo: DestinationRepository
  ) {}

  // ========================= PACKAGES =========================

  async listPackages(query: {
    page?: number;
    limit?: number;
    categoryId?: string;
    destinationId?: string;
    status?: PackageStatus;
    isFeatured?: boolean;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.packageRepo.findAll({
      skip,
      take: limit,
      categoryId: query.categoryId,
      destinationId: query.destinationId,
      status: query.status,
      isFeatured: query.isFeatured,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPackageById(id: string) {
    const pkg = await this.packageRepo.findById(id);
    if (!pkg) {
      throw new NotFoundException(`Package with ID ${id} not found`);
    }
    return pkg;
  }

  async getPackageByCode(code: string) {
    const pkg = await this.packageRepo.findByCode(code);
    if (!pkg) {
      throw new NotFoundException(`Package with code ${code} not found`);
    }
    return pkg;
  }

  async createPackage(dto: CreatePackageDto) {
    // Validate category exists
    const category = await this.categoryRepo.findById(dto.categoryId);
    if (!category) {
      throw new NotFoundException(`Category ${dto.categoryId} not found`);
    }

    // Validate destination exists
    const destination = await this.destinationRepo.findDestinationById(dto.destinationId);
    if (!destination) {
      throw new NotFoundException(`Destination ${dto.destinationId} not found`);
    }

    // Check code uniqueness
    const existing = await this.packageRepo.findByCode(dto.code);
    if (existing) {
      throw new ConflictException(`Package code ${dto.code} already exists`);
    }

    return this.packageRepo.create(dto);
  }

  async updatePackage(id: string, dto: UpdatePackageDto) {
    const pkg = await this.packageRepo.findById(id);
    if (!pkg) {
      throw new NotFoundException(`Package ${id} not found`);
    }

    if (dto.categoryId) {
      const category = await this.categoryRepo.findById(dto.categoryId);
      if (!category) throw new NotFoundException(`Category ${dto.categoryId} not found`);
    }

    if (dto.destinationId) {
      const destination = await this.destinationRepo.findDestinationById(dto.destinationId);
      if (!destination) throw new NotFoundException(`Destination ${dto.destinationId} not found`);
    }

    return this.packageRepo.update(id, dto);
  }

  async deletePackage(id: string) {
    const pkg = await this.packageRepo.findById(id);
    if (!pkg) {
      throw new NotFoundException(`Package ${id} not found`);
    }
    return this.packageRepo.softDelete(id);
  }

  // ========================= PRICING =========================

  async setPricing(packageId: string, dto: UpsertPricingDto) {
    const pkg = await this.packageRepo.findById(packageId);
    if (!pkg) {
      throw new NotFoundException(`Package ${packageId} not found`);
    }
    return this.packageRepo.upsertPricing({ packageId, ...dto });
  }

  // ========================= AVAILABILITY =========================

  async addAvailability(packageId: string, dto: CreateAvailabilityDto) {
    const pkg = await this.packageRepo.findById(packageId);
    if (!pkg) {
      throw new NotFoundException(`Package ${packageId} not found`);
    }
    return this.packageRepo.createAvailability({
      packageId,
      availableFrom: new Date(dto.availableFrom),
      availableUntil: new Date(dto.availableUntil),
      seatsAvailable: dto.seatsAvailable,
    });
  }

  async updateAvailability(availabilityId: string, dto: UpdateAvailabilityDto) {
    const updateData: any = {};
    if (dto.availableFrom) updateData.availableFrom = new Date(dto.availableFrom);
    if (dto.availableUntil) updateData.availableUntil = new Date(dto.availableUntil);
    if (dto.seatsAvailable !== undefined) updateData.seatsAvailable = dto.seatsAvailable;
    if (dto.bookingStatus) updateData.bookingStatus = dto.bookingStatus;

    return this.packageRepo.updateAvailability(availabilityId, updateData);
  }

  async deleteAvailability(availabilityId: string) {
    return this.packageRepo.updateAvailability(availabilityId, { deletedAt: new Date() });
  }

  // ========================= IMAGES =========================

  async addImage(packageId: string, dto: AddImageDto) {
    const pkg = await this.packageRepo.findById(packageId);
    if (!pkg) {
      throw new NotFoundException(`Package ${packageId} not found`);
    }
    return this.packageRepo.addImage({ packageId, ...dto });
  }

  async removeImage(imageId: string) {
    return this.packageRepo.removeImage(imageId);
  }

  // ========================= CATEGORIES =========================

  async listCategories(isActive?: boolean) {
    return this.categoryRepo.findAll({ isActive });
  }

  async createCategory(dto: CreateCategoryDto) {
    // Auto-generate slug from name
    const slug = dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const existing = await this.categoryRepo.findBySlug(slug);
    if (existing) {
      throw new ConflictException(`Category slug '${slug}' already exists`);
    }
    return this.categoryRepo.create({ ...dto, slug });
  }

  async deleteCategory(id: string) {
    const cat = await this.categoryRepo.findById(id);
    if (!cat) throw new NotFoundException(`Category ${id} not found`);
    return this.categoryRepo.softDelete(id);
  }

  // ========================= DESTINATIONS =========================

  async listCountries() {
    return this.destinationRepo.findAllCountries();
  }

  async createCountry(dto: CreateCountryDto) {
    return this.destinationRepo.createCountry(dto.name, dto.code || '');
  }

  private async getOrCreateDefaultState(countryId: string): Promise<string> {
    const prisma = (this.destinationRepo as any).prisma.client;
    let state = await prisma.state.findFirst({
      where: { countryId, deletedAt: null },
    });
    if (!state) {
      state = await prisma.state.create({
        data: {
          name: 'Default Region',
          countryId,
        },
      });
    }
    return state.id;
  }

  async listCities(countryId: string) {
    return this.destinationRepo.findCitiesByCountry(countryId);
  }

  async createCity(dto: CreateCityDto) {
    const stateId = await this.getOrCreateDefaultState(dto.countryId);
    return this.destinationRepo.createCity({
      name: dto.name,
      countryId: dto.countryId,
      stateId,
    });
  }

  async listDestinations(params?: { countryId?: string; cityId?: string; search?: string }) {
    return this.destinationRepo.findAllDestinations(params);
  }

  async getDestinationById(id: string) {
    const dest = await this.destinationRepo.findDestinationById(id);
    if (!dest) {
      throw new NotFoundException(`Destination with ID '${id}' not found.`);
    }
    return dest;
  }

  async createDestination(dto: CreateDestinationDto) {
    const stateId = await this.getOrCreateDefaultState(dto.countryId);
    return this.destinationRepo.createDestination({
      name: dto.name,
      shortDescription: dto.shortDescription,
      countryId: dto.countryId,
      stateId,
      cityId: dto.cityId,
    });
  }
}
