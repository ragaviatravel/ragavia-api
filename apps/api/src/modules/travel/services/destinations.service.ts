import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DestinationRepository } from '../repositories/destination.repository';
import { CreateDestinationDto, UpdateDestinationDto, DestinationQueryDto, CreateCountryDto, CreateCityDto } from '../dto/destination.dto';

@Injectable()
export class DestinationsService {
  constructor(private destinationRepository: DestinationRepository) {}

  // Helper to ensure a state exists for a country
  private async getOrCreateDefaultState(countryId: string): Promise<string> {
    const prisma = (this.destinationRepository as any).prisma.client;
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

  // Destination actions
  async createDestination(dto: CreateDestinationDto) {
    // Validate countryId
    const country = await this.destinationRepository.findCountryById(dto.countryId);
    if (!country) {
      throw new NotFoundException(`Country with ID '${dto.countryId}' does not exist.`);
    }

    // Validate cityId if provided
    if (dto.cityId) {
      const city = await this.destinationRepository.findCityById(dto.cityId);
      if (!city) {
        throw new NotFoundException(`City with ID '${dto.cityId}' does not exist.`);
      }
      if (city.countryId !== dto.countryId) {
        throw new ConflictException(`City with ID '${dto.cityId}' does not belong to country '${dto.countryId}'.`);
      }
    }

    const stateId = await this.getOrCreateDefaultState(dto.countryId);

    return this.destinationRepository.createDestination({
      name: dto.name,
      shortDescription: dto.description,
      countryId: dto.countryId,
      stateId,
      cityId: dto.cityId || null,
    });
  }

  async getDestinations(query: DestinationQueryDto) {
    const { page = 1, limit = 10, q, countryId, cityId } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (countryId) {
      where.countryId = countryId;
    }
    if (cityId) {
      where.cityId = cityId;
    }

    const total = await this.destinationRepository.countDestinations(where);
    const data = await this.destinationRepository.findManyDestinations({
      skip,
      take: limit,
      where,
      orderBy: { createdAt: 'desc' },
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

  async getDestinationById(id: string) {
    const destination = await this.destinationRepository.findDestinationById(id);
    if (!destination) {
      throw new NotFoundException(`Destination with ID '${id}' not found.`);
    }
    return destination;
  }

  async updateDestination(id: string, dto: UpdateDestinationDto) {
    const dest = await this.getDestinationById(id);

    if (dto.countryId) {
      const country = await this.destinationRepository.findCountryById(dto.countryId);
      if (!country) {
        throw new NotFoundException(`Country with ID '${dto.countryId}' does not exist.`);
      }
    }

    if (dto.cityId) {
      const city = await this.destinationRepository.findCityById(dto.cityId);
      if (!city) {
        throw new NotFoundException(`City with ID '${dto.cityId}' does not exist.`);
      }
    }

    const countryId = dto.countryId || dest.countryId;
    const stateId = await this.getOrCreateDefaultState(countryId);

    return this.destinationRepository.updateDestination(id, {
      name: dto.name,
      shortDescription: dto.description,
      countryId: dto.countryId,
      stateId,
      cityId: dto.cityId || null,
    });
  }

  async deleteDestination(id: string) {
    await this.getDestinationById(id);
    await this.destinationRepository.deleteDestination(id);
    return { success: true, message: `Destination successfully deleted.` };
  }

  // Country actions
  async createCountry(dto: CreateCountryDto) {
    return this.destinationRepository.createCountry({
      name: dto.name,
      code: dto.code,
    });
  }

  async getCountries() {
    const data = await this.destinationRepository.findManyCountries();
    return { data };
  }

  // City actions
  async createCity(dto: CreateCityDto) {
    // Validate countryId
    const country = await this.destinationRepository.findCountryById(dto.countryId);
    if (!country) {
      throw new NotFoundException(`Country with ID '${dto.countryId}' does not exist.`);
    }

    const stateId = await this.getOrCreateDefaultState(dto.countryId);

    return this.destinationRepository.createCity({
      name: dto.name,
      countryId: dto.countryId,
      stateId,
    });
  }

  async getCities(countryId?: string) {
    const where: any = {};
    if (countryId) {
      where.countryId = countryId;
    }
    const data = await this.destinationRepository.findManyCities(where);
    return { data };
  }
}
