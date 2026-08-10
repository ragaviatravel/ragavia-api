import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { State, Prisma } from '../../../common/database';

@Injectable()
export class StateRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    countryId?: string;
    isActive?: boolean;
    status?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.StateWhereInput = {
      deletedAt: null,
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.status && { status: params.status }),
      ...(params.countryId && { countryId: params.countryId }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy: Prisma.StateOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { name: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.state.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy,
        include: {
          country: true,
        },
      }),
      this.prisma.client.state.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<State | null> {
    return this.prisma.client.state.findFirst({
      where: { id, deletedAt: null },
      include: {
        country: true,
      },
    }) as any;
  }

  async findByNameAndCountry(name: string, countryId: string): Promise<State | null> {
    return this.prisma.client.state.findFirst({
      where: { name, countryId, deletedAt: null },
    });
  }

  async create(data: Prisma.StateUncheckedCreateInput): Promise<State> {
    return this.prisma.client.state.create({ data }) as any;
  }

  async update(id: string, data: Prisma.StateUncheckedUpdateInput): Promise<State> {
    return this.prisma.client.state.update({
      where: { id },
      data,
      include: {
        country: true,
      },
    }) as any;
  }

  async softDelete(id: string): Promise<State> {
    return this.prisma.client.state.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    return this.prisma.client.state.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  async bulkStatusChange(ids: string[], status: string, isActive: boolean): Promise<Prisma.BatchPayload> {
    return this.prisma.client.state.updateMany({
      where: { id: { in: ids } },
      data: { status, isActive },
    });
  }
}
