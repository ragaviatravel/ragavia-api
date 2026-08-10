import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Category, Prisma } from '../../../common/database';

@Injectable()
export class CategoryRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params?: { isActive?: boolean }): Promise<Category[]> {
    return this.prisma.client.category.findMany({
      where: {
        deletedAt: null,
        ...(params?.isActive !== undefined && { isActive: params.isActive }),
      },
      orderBy: { name: 'asc' },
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

  async create(data: { name: string; slug: string; description?: string }): Promise<Category> {
    return this.prisma.client.category.create({ data });
  }

  async update(id: string, data: Prisma.CategoryUpdateInput): Promise<Category> {
    return this.prisma.client.category.update({ where: { id }, data });
  }

  async softDelete(id: string): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
