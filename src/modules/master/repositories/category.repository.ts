import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Category, Prisma } from '../../../common/database';

@Injectable()
export class CategoryRepository {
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
    const where: Prisma.CategoryWhereInput = {
      deletedAt: null,
      ...(params.isActive !== undefined && { isActive: params.isActive }),
      ...(params.status && { status: params.status }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const orderBy: Prisma.CategoryOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { name: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.category.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy,
      }),
      this.prisma.client.category.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Category | null> {
    return this.prisma.client.category.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findBySlug(slug: string): Promise<Category | null> {
    return this.prisma.client.category.findFirst({
      where: { slug, deletedAt: null },
    });
  }

  async create(data: Prisma.CategoryCreateInput): Promise<Category> {
    return this.prisma.client.category.create({ data });
  }

  async update(id: string, data: Prisma.CategoryUpdateInput): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async bulkDelete(ids: string[]): Promise<Prisma.BatchPayload> {
    return this.prisma.client.category.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  async bulkStatusChange(ids: string[], status: string, isActive: boolean): Promise<Prisma.BatchPayload> {
    return this.prisma.client.category.updateMany({
      where: { id: { in: ids } },
      data: { status, isActive },
    });
  }
}
