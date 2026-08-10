import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Category, Prisma } from '../../../common/database';

@Injectable()
export class CategoryRepository {
  constructor(private prisma: PrismaService) {}

  async count(where: Prisma.CategoryWhereInput): Promise<number> {
    return this.prisma.client.category.count({
      where: {
        ...where,
        deletedAt: null,
      },
    });
  }

  async findMany(params: {
    skip?: number;
    take?: number;
    where?: Prisma.CategoryWhereInput;
    orderBy?: Prisma.CategoryOrderByWithRelationInput;
  }): Promise<Category[]> {
    const { skip, take, where, orderBy } = params;
    return this.prisma.client.category.findMany({
      skip,
      take,
      where: {
        ...where,
        deletedAt: null,
      },
      orderBy,
    });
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
    return this.prisma.client.category.create({
      data,
    });
  }

  async update(id: string, data: Prisma.CategoryUpdateInput): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }
}
