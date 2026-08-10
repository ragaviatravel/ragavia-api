import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Country, Prisma } from '../../../common/database';

@Injectable()
export class CountryRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.CountryWhereInput = {
      deletedAt: null,
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.status && { status: params.status }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
          { code: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy: Prisma.CountryOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { name: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.country.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy,
      }),
      this.prisma.client.country.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Country | null> {
    return this.prisma.client.country.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findByCode(code: string): Promise<Country | null> {
    return this.prisma.client.country.findFirst({
      where: { code, deletedAt: null },
    });
  }

  async create(data: Prisma.CountryCreateInput): Promise<Country> {
    return this.prisma.client.country.create({ data });
  }

  async update(id: string, data: Prisma.CountryUpdateInput): Promise<Country> {
    return this.prisma.client.country.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string): Promise<Country> {
    return this.prisma.client.country.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    return this.prisma.client.country.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  async bulkStatusChange(ids: string[], status: string, isActive: boolean): Promise<Prisma.BatchPayload> {
    return this.prisma.client.country.updateMany({
      where: { id: { in: ids } },
      data: { status, isActive },
    });
  }
}
