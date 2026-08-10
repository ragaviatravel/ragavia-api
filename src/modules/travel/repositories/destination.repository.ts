import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Destination, Country, City, Prisma } from '../../../common/database';

@Injectable()
export class DestinationRepository {
  constructor(private prisma: PrismaService) {}

  // Destination Operations
  async countDestinations(where: Prisma.DestinationWhereInput): Promise<number> {
    return this.prisma.client.destination.count({
      where: {
        ...where,
        deletedAt: null,
      },
    });
  }

  async findManyDestinations(params: {
    skip?: number;
    take?: number;
    where?: Prisma.DestinationWhereInput;
    orderBy?: Prisma.DestinationOrderByWithRelationInput;
  }): Promise<(Destination & { country: Country; city: City | null })[]> {
    const { skip, take, where, orderBy } = params;
    return this.prisma.client.destination.findMany({
      skip,
      take,
      where: {
        ...where,
        deletedAt: null,
      },
      include: {
        country: true,
        city: true,
      },
      orderBy,
    });
  }

  async findDestinationById(id: string): Promise<(Destination & { country: Country; city: City | null }) | null> {
    return this.prisma.client.destination.findFirst({
      where: { id, deletedAt: null },
      include: {
        country: true,
        city: true,
      },
    });
  }

  async createDestination(data: Prisma.DestinationUncheckedCreateInput): Promise<Destination> {
    return this.prisma.client.destination.create({
      data,
    });
  }

  async updateDestination(id: string, data: Prisma.DestinationUncheckedUpdateInput): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data,
    });
  }

  async deleteDestination(id: string): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }

  // Country Operations
  async findManyCountries(): Promise<Country[]> {
    return this.prisma.client.country.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async findCountryById(id: string): Promise<Country | null> {
    return this.prisma.client.country.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async createCountry(data: Prisma.CountryCreateInput): Promise<Country> {
    return this.prisma.client.country.create({
      data,
    });
  }

  // City Operations
  async findManyCities(where?: Prisma.CityWhereInput): Promise<City[]> {
    return this.prisma.client.city.findMany({
      where: {
        ...where,
        deletedAt: null,
      },
      orderBy: { name: 'asc' },
      include: {
        country: true,
      },
    });
  }

  async findCityById(id: string): Promise<City | null> {
    return this.prisma.client.city.findFirst({
      where: { id, deletedAt: null },
      include: {
        country: true,
      },
    });
  }

  async createCity(data: Prisma.CityUncheckedCreateInput): Promise<City> {
    return this.prisma.client.city.create({
      data,
    });
  }
}
