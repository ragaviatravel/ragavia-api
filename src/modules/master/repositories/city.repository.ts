import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { City, Prisma } from '../../../common/database';

@Injectable()
export class CityRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    countryId?: string;
    stateId?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.CityWhereInput = {
      deletedAt: null,
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.status && { status: params.status }),
      ...(params.countryId && { countryId: params.countryId }),
      ...(params.stateId && { stateId: params.stateId }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy: Prisma.CityOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { name: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.city.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy,
        include: {
          country: true,
          state: true,
        },
      }),
      this.prisma.client.city.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<City | null> {
    return this.prisma.client.city.findFirst({
      where: { id, deletedAt: null },
      include: {
        country: true,
        state: true,
      },
    }) as any;
  }

  async findByNameAndState(name: string, stateId: string): Promise<City | null> {
    return this.prisma.client.city.findFirst({
      where: { name, stateId, deletedAt: null },
    });
  }

  async create(data: Prisma.CityUncheckedCreateInput): Promise<City> {
    return this.prisma.client.city.create({ data }) as any;
  }

  async update(id: string, data: Prisma.CityUncheckedUpdateInput): Promise<City> {
    return this.prisma.client.city.update({
      where: { id },
      data,
      include: {
        country: true,
        state: true,
      },
    }) as any;
  }

  async softDelete(id: string): Promise<City> {
    return this.prisma.client.city.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    return this.prisma.client.city.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  async bulkStatusChange(ids: string[], status: string, isActive: boolean): Promise<Prisma.BatchPayload> {
    return this.prisma.client.city.updateMany({
      where: { id: { in: ids } },
      data: { status, isActive },
    });
  }
}
