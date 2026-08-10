import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { CategoryRepository } from '../repositories/category.repository';
import { CreateCategoryDto, UpdateCategoryDto, CategoryQueryDto } from '../dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(private categoryRepository: CategoryRepository) {}

  async createCategory(dto: CreateCategoryDto) {
    const existing = await this.categoryRepository.findBySlug(dto.slug);
    if (existing) {
      throw new ConflictException(`Category with slug '${dto.slug}' already exists.`);
    }

    return this.categoryRepository.create({
      name: dto.name,
      slug: dto.slug,
      description: dto.description,
      isActive: dto.isActive ?? true,
    });
  }

  async getCategories(query: CategoryQueryDto) {
    const { page = 1, limit = 10, q, isActive } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const total = await this.categoryRepository.count(where);
    const data = await this.categoryRepository.findMany({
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

  async getCategoryById(id: string) {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new NotFoundException(`Category with ID '${id}' not found.`);
    }
    return category;
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    // Check if category exists
    await this.getCategoryById(id);

    if (dto.slug) {
      const existing = await this.categoryRepository.findBySlug(dto.slug);
      if (existing && existing.id !== id) {
        throw new ConflictException(`Category with slug '${dto.slug}' already exists.`);
      }
    }

    return this.categoryRepository.update(id, dto);
  }

  async deleteCategory(id: string) {
    await this.getCategoryById(id);
    await this.categoryRepository.delete(id);
    return { success: true, message: `Category successfully deleted.` };
  }
}
