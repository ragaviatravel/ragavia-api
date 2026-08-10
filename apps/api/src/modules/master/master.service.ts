import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CategoryRepository } from './repositories/category.repository';
import { CountryRepository } from './repositories/country.repository';
import { StateRepository } from './repositories/state.repository';
import { CityRepository } from './repositories/city.repository';
import { DestinationRepository } from './repositories/destination.repository';
import { PrismaService } from '../database/prisma.service';

import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto';
import { CreateStateDto, UpdateStateDto } from './dto/state.dto';
import { CreateCityDto, UpdateCityDto } from './dto/city.dto';
import { CreateDestinationDto, UpdateDestinationDto } from './dto/destination.dto';

@Injectable()
export class MasterService {
  constructor(
    private categoryRepo: CategoryRepository,
    private countryRepo: CountryRepository,
    private stateRepo: StateRepository,
    private cityRepo: CityRepository,
    private destinationRepo: DestinationRepository,
    private prisma: PrismaService
  ) {}

  // Helper to synchronize status and isActive fields
  private syncStatusAndActive(dto: any, defaultStatus = 'ACTIVE') {
    const status = dto.status !== undefined 
      ? dto.status 
      : (dto.isActive !== undefined ? (dto.isActive ? 'ACTIVE' : 'INACTIVE') : defaultStatus);
    const isActive = status === 'ACTIVE';
    return { status, isActive };
  }

  // ================= CATEGORIES =================
  async listCategories(query: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.categoryRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      isActive: query.isActive,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getCategoryById(id: string) {
    const cat = await this.categoryRepo.findById(id);
    if (!cat) throw new NotFoundException(`Category with ID ${id} not found`);
    return cat;
  }

  // Helper to generate a unique slug from name
  private async generateUniqueSlug(name: string, existingId?: string): Promise<string> {
    let baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!baseSlug) baseSlug = 'category';
    let slug = baseSlug;
    let counter = 0;
    let isUnique = false;
    while (!isUnique) {
      const existing = await this.categoryRepo.findBySlug(slug);
      if (!existing || existing.id === existingId) {
        isUnique = true;
      } else {
        counter++;
        slug = `${baseSlug}-${counter}`;
      }
    }
    return slug;
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = await this.generateUniqueSlug(dto.name);
    const sync = this.syncStatusAndActive(dto);
    return this.categoryRepo.create({
      ...dto,
      ...sync,
      slug,
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    await this.getCategoryById(id);

    // Auto-regenerate slug if name is changing
    let slug: string | undefined;
    if (dto.name) {
      slug = await this.generateUniqueSlug(dto.name, id);
    }

    const sync = this.syncStatusAndActive(dto);
    return this.categoryRepo.update(id, {
      ...dto,
      ...sync,
      ...(slug && { slug }),
    });
  }

  async deleteCategory(id: string) {
    await this.getCategoryById(id);
    return this.categoryRepo.softDelete(id);
  }

  async bulkDeleteCategories(ids: string[]) {
    return this.categoryRepo.bulkDelete(ids);
  }

  async bulkStatusCategories(ids: string[], status: string) {
    const isActive = status === 'ACTIVE';
    return this.categoryRepo.bulkStatusChange(ids, status, isActive);
  }

  // ================= COUNTRIES =================
  async listCountries(query: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.countryRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      isActive: query.isActive,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getCountryById(id: string) {
    const country = await this.countryRepo.findById(id);
    if (!country) throw new NotFoundException(`Country with ID ${id} not found`);
    return country;
  }

  async createCountry(dto: CreateCountryDto) {
    if (dto.code) {
      const codeUpper = dto.code.toUpperCase();
      const existing = await this.countryRepo.findByCode(codeUpper);
      if (existing) throw new ConflictException(`Country code '${dto.code}' already exists`);
    }

    const sync = this.syncStatusAndActive(dto);
    return this.countryRepo.create({
      ...dto,
      ...sync,
      ...(dto.code && { code: dto.code.toUpperCase() }),
    });
  }

  async updateCountry(id: string, dto: UpdateCountryDto) {
    await this.getCountryById(id);
    if (dto.code) {
      const codeUpper = dto.code.toUpperCase();
      const existing = await this.countryRepo.findByCode(codeUpper);
      if (existing && existing.id !== id) {
        throw new ConflictException(`Country code '${dto.code}' already exists`);
      }
    }

    const sync = this.syncStatusAndActive(dto);
    return this.countryRepo.update(id, {
      ...dto,
      ...sync,
      ...(dto.code && { code: dto.code.toUpperCase() }),
    });
  }

  async deleteCountry(id: string) {
    await this.getCountryById(id);
    return this.countryRepo.softDelete(id);
  }

  async bulkDeleteCountries(ids: string[]) {
    return this.countryRepo.bulkDelete(ids);
  }

  async bulkStatusCountries(ids: string[], status: string) {
    const isActive = status === 'ACTIVE';
    return this.countryRepo.bulkStatusChange(ids, status, isActive);
  }

  // ================= STATES =================
  async listStates(query: {
    page?: number;
    limit?: number;
    search?: string;
    countryId?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.stateRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      countryId: query.countryId,
      isActive: query.isActive,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getStateById(id: string) {
    const state = await this.stateRepo.findById(id);
    if (!state) throw new NotFoundException(`State with ID ${id} not found`);
    return state;
  }

  async createState(dto: CreateStateDto) {
    await this.getCountryById(dto.countryId);
    const existing = await this.stateRepo.findByNameAndCountry(dto.name, dto.countryId);
    if (existing) throw new ConflictException(`State '${dto.name}' already registered under this country`);

    const sync = this.syncStatusAndActive(dto);
    return this.stateRepo.create({
      ...dto,
      ...sync,
    });
  }

  async updateState(id: string, dto: UpdateStateDto) {
    const state = await this.getStateById(id);
    const countryId = dto.countryId || state.countryId;
    if (dto.countryId) {
      await this.getCountryById(dto.countryId);
    }
    if (dto.name || dto.countryId) {
      const name = dto.name || state.name;
      const existing = await this.stateRepo.findByNameAndCountry(name, countryId);
      if (existing && existing.id !== id) {
        throw new ConflictException(`State '${name}' already registered under this country`);
      }
    }

    const sync = this.syncStatusAndActive(dto);
    return this.stateRepo.update(id, {
      ...dto,
      ...sync,
    });
  }

  async deleteState(id: string) {
    await this.getStateById(id);
    return this.stateRepo.softDelete(id);
  }

  async bulkDeleteStates(ids: string[]) {
    return this.stateRepo.bulkDelete(ids);
  }

  async bulkStatusStates(ids: string[], status: string) {
    const isActive = status === 'ACTIVE';
    return this.stateRepo.bulkStatusChange(ids, status, isActive);
  }

  // ================= CITIES =================
  async listCities(query: {
    page?: number;
    limit?: number;
    search?: string;
    countryId?: string;
    stateId?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.cityRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      countryId: query.countryId,
      stateId: query.stateId,
      isActive: query.isActive,
      status: query.status,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getCityById(id: string) {
    const city = await this.cityRepo.findById(id);
    if (!city) throw new NotFoundException(`City with ID ${id} not found`);
    return city;
  }

  async createCity(dto: CreateCityDto) {
    await this.getCountryById(dto.countryId);
    const state = await this.getStateById(dto.stateId);
    if (state.countryId !== dto.countryId) {
      throw new ConflictException(`Referenced State does not belong to the selected Country`);
    }

    const existing = await this.cityRepo.findByNameAndState(dto.name, dto.stateId);
    if (existing) throw new ConflictException(`City '${dto.name}' already registered under this state`);

    const sync = this.syncStatusAndActive(dto);
    return this.cityRepo.create({
      ...dto,
      ...sync,
    });
  }

  async updateCity(id: string, dto: UpdateCityDto) {
    const city = await this.getCityById(id);
    const countryId = dto.countryId || city.countryId;
    const stateId = dto.stateId || city.stateId;

    if (dto.countryId) await this.getCountryById(dto.countryId);
    if (dto.stateId) {
      const state = await this.getStateById(dto.stateId);
      if (state.countryId !== countryId) {
        throw new ConflictException(`Referenced State does not belong to the selected Country`);
      }
    }

    if (dto.name || dto.stateId) {
      const name = dto.name || city.name;
      const existing = await this.cityRepo.findByNameAndState(name, stateId);
      if (existing && existing.id !== id) {
        throw new ConflictException(`City '${name}' already registered under this state`);
      }
    }

    const sync = this.syncStatusAndActive(dto);
    return this.cityRepo.update(id, {
      ...dto,
      ...sync,
    });
  }

  async deleteCity(id: string) {
    await this.getCityById(id);
    return this.cityRepo.softDelete(id);
  }

  async bulkDeleteCities(ids: string[]) {
    return this.cityRepo.bulkDelete(ids);
  }

  async bulkStatusCities(ids: string[], status: string) {
    const isActive = status === 'ACTIVE';
    return this.cityRepo.bulkStatusChange(ids, status, isActive);
  }

  // ================= DEPENDENCIES CHECKING =================
  async checkDependencies(type: 'category' | 'country' | 'state' | 'city', id: string) {
    const counts = {
      states: 0,
      cities: 0,
      destinations: 0,
      packages: 0,
    };

    if (type === 'category') {
      counts.packages = await this.prisma.client.package.count({
        where: { categoryId: id, deletedAt: null },
      });
    } else if (type === 'country') {
      const [states, cities, destinations] = await Promise.all([
        this.prisma.client.state.count({ where: { countryId: id, deletedAt: null } }),
        this.prisma.client.city.count({ where: { countryId: id, deletedAt: null } }),
        this.prisma.client.destination.count({ where: { countryId: id, deletedAt: null } }),
      ]);
      counts.states = states;
      counts.cities = cities;
      counts.destinations = destinations;
    } else if (type === 'state') {
      const [cities, destinations] = await Promise.all([
        this.prisma.client.city.count({ where: { stateId: id, deletedAt: null } }),
        this.prisma.client.destination.count({ where: { stateId: id, deletedAt: null } }),
      ]);
      counts.cities = cities;
      counts.destinations = destinations;
    } else if (type === 'city') {
      counts.destinations = await this.prisma.client.destination.count({
        where: { cityId: id, deletedAt: null },
      });
    }

    return counts;
  }

  // ================= DESTINATIONS =================
  async listDestinations(query: {
    page?: number;
    limit?: number;
    search?: string;
    countryId?: string;
    stateId?: string;
    cityId?: string;
    isActive?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.destinationRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      countryId: query.countryId,
      stateId: query.stateId,
      cityId: query.cityId,
      isActive: query.isActive,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getDestinationById(id: string) {
    const dest = await this.destinationRepo.findById(id);
    if (!dest) throw new NotFoundException(`Destination with ID ${id} not found`);
    return dest;
  }

  async createDestination(dto: CreateDestinationDto) {
    await this.getCountryById(dto.countryId);
    const state = await this.getStateById(dto.stateId);
    if (state.countryId !== dto.countryId) {
      throw new ConflictException(`Referenced State does not belong to the selected Country`);
    }

    if (dto.cityId) {
      const city = await this.getCityById(dto.cityId);
      if (city.stateId !== dto.stateId) {
        throw new ConflictException(`Referenced City does not belong to the selected State`);
      }
    }

    let baseSlug = dto.slug || dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (!baseSlug) {
      baseSlug = 'destination';
    }
    let slug = baseSlug;
    let isUnique = false;
    let counter = 0;
    while (!isUnique) {
      const existing = await this.destinationRepo.findBySlug(slug);
      if (!existing) {
        isUnique = true;
      } else {
        counter++;
        slug = `${baseSlug}-${counter}`;
      }
    }

    return this.destinationRepo.create({
      ...dto,
      slug,
    });
  }

  async updateDestination(id: string, dto: UpdateDestinationDto) {
    const dest = await this.getDestinationById(id);
    const countryId = dto.countryId || dest.countryId;
    const stateId = dto.stateId || dest.stateId;

    if (dto.countryId) await this.getCountryById(dto.countryId);
    if (dto.stateId) {
      const state = await this.getStateById(dto.stateId);
      if (state.countryId !== countryId) {
        throw new ConflictException(`Referenced State does not belong to the selected Country`);
      }
    }

    if (dto.cityId) {
      const city = await this.getCityById(dto.cityId);
      if (city.stateId !== stateId) {
        throw new ConflictException(`Referenced City does not belong to the selected State`);
      }
    }

    let slug = dto.slug;
    if (slug && slug !== dest.slug) {
      const baseSlug = slug.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      slug = baseSlug;
      let isUnique = false;
      let counter = 0;
      while (!isUnique) {
        const existing = await this.destinationRepo.findBySlug(slug);
        if (!existing || existing.id === id) {
          isUnique = true;
        } else {
          counter++;
          slug = `${baseSlug}-${counter}`;
        }
      }
    }

    return this.destinationRepo.update(id, {
      ...dto,
      ...(slug && { slug }),
    });
  }

  async deleteDestination(id: string) {
    await this.getDestinationById(id);
    return this.destinationRepo.softDelete(id);
  }
}
