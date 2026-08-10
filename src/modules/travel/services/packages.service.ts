import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PackageRepository } from '../repositories/package.repository';
import { CategoryRepository } from '../repositories/category.repository';
import { DestinationRepository } from '../repositories/destination.repository';
import { CreatePackageDto, UpdatePackageDto, PackageQueryDto } from '../dto/package.dto';

@Injectable()
export class PackagesService {
  constructor(
    private packageRepository: PackageRepository,
    private categoryRepository: CategoryRepository,
    private destinationRepository: DestinationRepository
  ) {}

  async createPackage(dto: CreatePackageDto) {
    // 1. Verify code uniqueness
    const existing = await this.packageRepository.findPackageByCode(dto.code);
    if (existing) {
      throw new ConflictException(`Package with code '${dto.code}' already exists.`);
    }

    // 2. Validate category
    const category = await this.categoryRepository.findById(dto.categoryId);
    if (!category) {
      throw new NotFoundException(`Category with ID '${dto.categoryId}' not found.`);
    }

    // 3. Validate destination
    const destination = await this.destinationRepository.findDestinationById(dto.destinationId);
    if (!destination) {
      throw new NotFoundException(`Destination with ID '${dto.destinationId}' not found.`);
    }

    return this.packageRepository.createPackage(dto);
  }

  async getPackages(query: PackageQueryDto) {
    const {
      page = 1,
      limit = 10,
      q,
      categoryId,
      destinationId,
      status,
      isFeatured,
      type,
      sortField = 'createdAt',
      sortOrder = 'desc',
    } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (destinationId) {
      where.destinationId = destinationId;
    }
    if (status) {
      where.status = status;
    }
    if (isFeatured !== undefined) {
      where.isFeatured = isFeatured;
    }
    if (type) {
      where.packageType = type;
    }

    const total = await this.packageRepository.countPackages(where);
    const data = await this.packageRepository.findManyPackages({
      skip,
      take: limit,
      where,
      orderBy: { [sortField]: sortOrder },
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

  async getPackageById(id: string) {
    const pkg = await this.packageRepository.findPackageById(id);
    if (!pkg) {
      throw new NotFoundException(`Package with ID '${id}' not found.`);
    }
    return pkg;
  }

  async updatePackage(id: string, dto: UpdatePackageDto) {
    // 1. Verify existence
    await this.getPackageById(id);

    // 2. Validate code uniqueness if changing
    if (dto.code) {
      const existing = await this.packageRepository.findPackageByCode(dto.code);
      if (existing && existing.id !== id) {
        throw new ConflictException(`Package with code '${dto.code}' already exists.`);
      }
    }

    // 3. Validate category if provided
    if (dto.categoryId) {
      const category = await this.categoryRepository.findById(dto.categoryId);
      if (!category) {
        throw new NotFoundException(`Category with ID '${dto.categoryId}' not found.`);
      }
    }

    // 4. Validate destination if provided
    if (dto.destinationId) {
      const destination = await this.destinationRepository.findDestinationById(dto.destinationId);
      if (!destination) {
        throw new NotFoundException(`Destination with ID '${dto.destinationId}' not found.`);
      }
    }

    return this.packageRepository.updatePackage(id, dto);
  }

  async deletePackage(id: string) {
    await this.getPackageById(id);
    await this.packageRepository.deletePackage(id);
    return { success: true, message: `Package successfully deleted.` };
  }
}
