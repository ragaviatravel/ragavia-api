import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Country, City, Destination, Prisma } from '../../../common/database';

@Injectable()
export class DestinationRepository {
  constructor(private prisma: PrismaService) {}

  // Countries
  async findAllCountries(): Promise<Country[]> {
    return this.prisma.client.country.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      include: { cities: { where: { deletedAt: null } } },
    });
  }

  async createCountry(name: string, code: string): Promise<Country> {
    return this.prisma.client.country.create({
      data: { name, code },
    });
  }

  // Cities
  async findCitiesByCountry(countryId: string): Promise<City[]> {
    return this.prisma.client.city.findMany({
      where: { countryId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async findCityById(id: string): Promise<City | null> {
    return this.prisma.client.city.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async createCity(data: { name: string; countryId: string; stateId: string }): Promise<City> {
    return this.prisma.client.city.create({
      data: {
        name: data.name,
        countryId: data.countryId,
        stateId: data.stateId,
      },
    }) as any;
  }

  // Destinations
  async findAllDestinations(params?: {
    countryId?: string;
    cityId?: string;
    search?: string;
  }): Promise<Destination[]> {
    const where: Prisma.DestinationWhereInput = {
      deletedAt: null,
      ...(params?.countryId && { countryId: params.countryId }),
      ...(params?.cityId && { cityId: params.cityId }),
      ...(params?.search && {
        name: { contains: params.search, mode: 'insensitive' as const },
      }),
    };

    return this.prisma.client.destination.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        country: true,
        city: true,
      },
    });
  }

  async findDestinationById(id: string): Promise<Destination | null> {
    return this.prisma.client.destination.findFirst({
      where: { id, deletedAt: null },
      include: { country: true, city: true },
    });
  }

  async createDestination(data: {
    name: string;
    shortDescription?: string;
    countryId: string;
    stateId: string;
    cityId?: string;
  }): Promise<Destination> {
    return this.prisma.client.destination.create({
      data: {
        name: data.name,
        shortDescription: data.shortDescription,
        countryId: data.countryId,
        stateId: data.stateId,
        cityId: data.cityId || null,
      },
      include: { country: true, city: true },
    });
  }

  async updateDestination(id: string, data: Prisma.DestinationUpdateInput): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data,
      include: { country: true, city: true },
    });
  }

  async softDeleteDestination(id: string): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
