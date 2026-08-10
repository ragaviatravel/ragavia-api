import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Destination, Prisma } from '../../../common/database';

@Injectable()
export class DestinationRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    countryId?: string;
    stateId?: string;
    cityId?: string;
    isActive?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.DestinationWhereInput = {
      deletedAt: null,
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.countryId && { countryId: params.countryId }),
      ...(params.stateId && { stateId: params.stateId }),
      ...(params.cityId && { cityId: params.cityId }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
          { shortDescription: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy: Prisma.DestinationOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { name: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.destination.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy,
        include: {
          country: true,
          state: true,
          city: true,
        },
      }),
      this.prisma.client.destination.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Destination | null> {
    return this.prisma.client.destination.findFirst({
      where: { id, deletedAt: null },
      include: {
        country: true,
        state: true,
        city: true,
      },
    }) as any;
  }

  async findBySlug(slug: string): Promise<Destination | null> {
    return this.prisma.client.destination.findFirst({
      where: { slug, deletedAt: null },
      include: {
        country: true,
        state: true,
        city: true,
      },
    }) as any;
  }

  async create(data: Prisma.DestinationUncheckedCreateInput): Promise<Destination> {
    return this.prisma.client.destination.create({
      data,
      include: {
        country: true,
        state: true,
        city: true,
      },
    }) as any;
  }

  async update(id: string, data: Prisma.DestinationUncheckedUpdateInput): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data,
      include: {
        country: true,
        state: true,
        city: true,
      },
    }) as any;
  }

  async softDelete(id: string): Promise<Destination> {
    return this.prisma.client.destination.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
