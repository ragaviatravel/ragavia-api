import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  Package,
  PackagePricing,
  PackageAvailability,
  PackageGallery,
  PackageItinerary,
  PackageInclusion,
  PackageExclusion,
  PackageStatus,
  PackageType,
  Prisma,
} from '../../../common/database';

@Injectable()
export class PackageRepository {
  constructor(private prisma: PrismaService) {}

  async findAll(params: {
    skip?: number;
    take?: number;
    categoryId?: string;
    destinationId?: string;
    status?: PackageStatus;
    packageType?: PackageType;
    isFeatured?: boolean;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    minPrice?: number;
    maxPrice?: number;
  }) {
    const where: Prisma.PackageWhereInput = {
      deletedAt: null,
      ...(params.categoryId && { categoryId: params.categoryId }),
      ...(params.destinationId && { destinationId: params.destinationId }),
      ...(params.status && { status: params.status }),
      ...(params.packageType && { packageType: params.packageType }),
      ...(params.isFeatured !== undefined && { isFeatured: params.isFeatured }),
      ...(params.search && {
        OR: [
          { name: { contains: params.search, mode: 'insensitive' as const } },
          { code: { contains: params.search, mode: 'insensitive' as const } },
          { description: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
      ...((params.minPrice !== undefined || params.maxPrice !== undefined) && {
        pricing: {
          adultPrice: {
            ...(params.minPrice !== undefined && { gte: params.minPrice }),
            ...(params.maxPrice !== undefined && { lte: params.maxPrice }),
          },
        },
      }),
    };

    const orderBy: Prisma.PackageOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'asc' }
      : { displayOrder: 'asc' };

    const [data, total] = await Promise.all([
      this.prisma.client.package.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 20,
        orderBy,
        include: {
          category: true,
          destination: {
            include: {
              country: true,
              city: true,
            },
          },
          pricing: true,
          images: { orderBy: { order: 'asc' } },
          availability: {
            where: { deletedAt: null },
            orderBy: { availableFrom: 'asc' },
          },
          itineraries: { orderBy: { day: 'asc' } },
          inclusions: true,
          exclusions: true,
        },
      }),
      this.prisma.client.package.count({ where }),
    ]);

    return { data, total };
  }

  async findById(id: string): Promise<Package | null> {
    return this.prisma.client.package.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        destination: {
          include: {
            country: true,
            city: true,
          },
        },
        pricing: true,
        images: { orderBy: { order: 'asc' } },
        availability: {
          where: { deletedAt: null },
          orderBy: { availableFrom: 'asc' },
        },
        itineraries: { orderBy: { day: 'asc' } },
        inclusions: true,
        exclusions: true,
      },
    }) as any;
  }

  async findByCode(code: string): Promise<Package | null> {
    return this.prisma.client.package.findUnique({
      where: { code },
      include: {
        category: true,
        destination: {
          include: {
            country: true,
            city: true,
          },
        },
        pricing: true,
        images: { orderBy: { order: 'asc' } },
        availability: {
          where: { deletedAt: null },
          orderBy: { availableFrom: 'asc' },
        },
        itineraries: { orderBy: { day: 'asc' } },
        inclusions: true,
        exclusions: true,
      },
    }) as any;
  }

  async create(data: {
    name: string;
    code: string;
    categoryId: string;
    destinationId: string;
    durationDays: number;
    durationNights: number;
    description: string;
    departureLocation?: string;
    arrivalLocation?: string;
    transportation?: string;
    accommodation?: string;
    mealPlan?: string;
    importantNotes?: string;
    packageType?: PackageType;
    isFeatured?: boolean;
    displayOrder?: number;
    status?: PackageStatus;
    itineraries?: { day: number; title: string; description: string }[];
    inclusions?: string[];
    exclusions?: string[];
  }): Promise<Package> {
    return this.prisma.client.$transaction(async (tx) => {
      const pkg = await tx.package.create({
        data: {
          name: data.name,
          code: data.code,
          categoryId: data.categoryId,
          destinationId: data.destinationId,
          durationDays: data.durationDays,
          durationNights: data.durationNights,
          description: data.description,
          departureLocation: data.departureLocation,
          arrivalLocation: data.arrivalLocation,
          transportation: data.transportation,
          accommodation: data.accommodation,
          mealPlan: data.mealPlan,
          importantNotes: data.importantNotes,
          packageType: data.packageType || PackageType.OWN,
          isFeatured: data.isFeatured || false,
          displayOrder: data.displayOrder || 0,
          status: data.status || PackageStatus.DRAFT,
        },
      });

      if (data.itineraries && data.itineraries.length > 0) {
        await tx.packageItinerary.createMany({
          data: data.itineraries.map((it) => ({
            packageId: pkg.id,
            day: it.day,
            title: it.title,
            description: it.description,
          })),
        });
      }

      if (data.inclusions && data.inclusions.length > 0) {
        await tx.packageInclusion.createMany({
          data: data.inclusions.map((content) => ({
            packageId: pkg.id,
            content,
          })),
        });
      }

      if (data.exclusions && data.exclusions.length > 0) {
        await tx.packageExclusion.createMany({
          data: data.exclusions.map((content) => ({
            packageId: pkg.id,
            content,
          })),
        });
      }

      return tx.package.findUnique({
        where: { id: pkg.id },
        include: {
          category: true,
          destination: true,
          itineraries: { orderBy: { day: 'asc' } },
          inclusions: true,
          exclusions: true,
        },
      });
    }) as any;
  }

  async update(
    id: string,
    data: {
      name?: string;
      categoryId?: string;
      destinationId?: string;
      durationDays?: number;
      durationNights?: number;
      description?: string;
      departureLocation?: string;
      arrivalLocation?: string;
      transportation?: string;
      accommodation?: string;
      mealPlan?: string;
      importantNotes?: string;
      packageType?: PackageType;
      isFeatured?: boolean;
      displayOrder?: number;
      isActive?: boolean;
      status?: PackageStatus;
      itineraries?: { day: number; title: string; description: string }[];
      inclusions?: string[];
      exclusions?: string[];
    }
  ): Promise<Package> {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.package.update({
        where: { id },
        data: {
          name: data.name,
          categoryId: data.categoryId,
          destinationId: data.destinationId,
          durationDays: data.durationDays,
          durationNights: data.durationNights,
          description: data.description,
          departureLocation: data.departureLocation,
          arrivalLocation: data.arrivalLocation,
          transportation: data.transportation,
          accommodation: data.accommodation,
          mealPlan: data.mealPlan,
          importantNotes: data.importantNotes,
          packageType: data.packageType,
          isFeatured: data.isFeatured,
          displayOrder: data.displayOrder,
          isActive: data.isActive,
          status: data.status,
        },
      });

      if (data.itineraries !== undefined) {
        await tx.packageItinerary.deleteMany({ where: { packageId: id } });
        if (data.itineraries.length > 0) {
          await tx.packageItinerary.createMany({
            data: data.itineraries.map((it) => ({
              packageId: id,
              day: it.day,
              title: it.title,
              description: it.description,
            })),
          });
        }
      }

      if (data.inclusions !== undefined) {
        await tx.packageInclusion.deleteMany({ where: { packageId: id } });
        if (data.inclusions.length > 0) {
          await tx.packageInclusion.createMany({
            data: data.inclusions.map((content) => ({
              packageId: id,
              content,
            })),
          });
        }
      }

      if (data.exclusions !== undefined) {
        await tx.packageExclusion.deleteMany({ where: { packageId: id } });
        if (data.exclusions.length > 0) {
          await tx.packageExclusion.createMany({
            data: data.exclusions.map((content) => ({
              packageId: id,
              content,
            })),
          });
        }
      }

      return tx.package.findUnique({
        where: { id },
        include: {
          category: true,
          destination: true,
          pricing: true,
          images: { orderBy: { order: 'asc' } },
          availability: { where: { deletedAt: null } },
          itineraries: { orderBy: { day: 'asc' } },
          inclusions: true,
          exclusions: true,
        },
      });
    }) as any;
  }

  async softDelete(id: string): Promise<Package> {
    return this.prisma.client.package.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // Pricing
  async upsertPricing(data: {
    packageId: string;
    adultPrice: number;
    childPrice: number;
    infantPrice: number;
    currency?: string;
    discountPrice?: number;
    tax?: number;
  }): Promise<PackagePricing> {
    return this.prisma.client.packagePricing.upsert({
      where: { packageId: data.packageId },
      update: {
        adultPrice: new Prisma.Decimal(data.adultPrice),
        childPrice: new Prisma.Decimal(data.childPrice),
        infantPrice: new Prisma.Decimal(data.infantPrice),
        currency: data.currency || 'USD',
        discountPrice: data.discountPrice !== undefined ? new Prisma.Decimal(data.discountPrice) : null,
        tax: data.tax !== undefined ? new Prisma.Decimal(data.tax) : null,
      },
      create: {
        packageId: data.packageId,
        adultPrice: new Prisma.Decimal(data.adultPrice),
        childPrice: new Prisma.Decimal(data.childPrice),
        infantPrice: new Prisma.Decimal(data.infantPrice),
        currency: data.currency || 'USD',
        discountPrice: data.discountPrice !== undefined ? new Prisma.Decimal(data.discountPrice) : null,
        tax: data.tax !== undefined ? new Prisma.Decimal(data.tax) : null,
      },
    });
  }

  // Availability
  async createAvailability(data: {
    packageId: string;
    availableFrom: Date;
    availableUntil: Date;
    seatsAvailable: number;
    minSeats?: number;
  }): Promise<PackageAvailability> {
    return this.prisma.client.packageAvailability.create({
      data: {
        packageId: data.packageId,
        availableFrom: data.availableFrom,
        availableUntil: data.availableUntil,
        seatsAvailable: data.seatsAvailable,
        minSeats: data.minSeats || 1,
      },
    });
  }

  async updateAvailability(id: string, data: Prisma.PackageAvailabilityUpdateInput): Promise<PackageAvailability> {
    return this.prisma.client.packageAvailability.update({
      where: { id },
      data,
    });
  }

  // Gallery
  async addImage(data: {
    packageId: string;
    url: string;
    isCover?: boolean;
    order?: number;
  }): Promise<PackageGallery> {
    return this.prisma.client.packageGallery.create({
      data: {
        packageId: data.packageId,
        url: data.url,
        isCover: data.isCover || false,
        order: data.order || 0,
      },
    });
  }

  async removeImage(id: string): Promise<PackageGallery> {
    return this.prisma.client.packageGallery.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
