import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Package, Prisma } from '../../../common/database';
import { CreatePackageDto, UpdatePackageDto } from '../dto/package.dto';

@Injectable()
export class PackageRepository {
  constructor(private prisma: PrismaService) {}

  async countPackages(where: Prisma.PackageWhereInput): Promise<number> {
    return this.prisma.client.package.count({
      where: {
        ...where,
        deletedAt: null,
      },
    });
  }

  async findManyPackages(params: {
    skip?: number;
    take?: number;
    where?: Prisma.PackageWhereInput;
    orderBy?: Prisma.PackageOrderByWithRelationInput;
  }) {
    const { skip, take, where, orderBy } = params;
    return this.prisma.client.package.findMany({
      skip,
      take,
      where: {
        ...where,
        deletedAt: null,
      },
      include: {
        category: true,
        destination: {
          include: {
            country: true,
            city: true,
          },
        },
        pricing: true,
        availability: {
          where: { deletedAt: null },
        },
        images: {
          where: { deletedAt: null },
          orderBy: { order: 'asc' },
        },
        itineraries: { orderBy: { day: 'asc' } },
        inclusions: true,
        exclusions: true,
      },
      orderBy,
    });
  }

  async findPackageById(id: string) {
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
        availability: {
          where: { deletedAt: null },
        },
        images: {
          where: { deletedAt: null },
          orderBy: { order: 'asc' },
        },
        itineraries: { orderBy: { day: 'asc' } },
        inclusions: true,
        exclusions: true,
      },
    });
  }

  async findPackageByCode(code: string) {
    return this.prisma.client.package.findFirst({
      where: { code, deletedAt: null },
    });
  }

  async createPackage(data: CreatePackageDto) {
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
          packageType: data.packageType,
          isFeatured: data.isFeatured ?? false,
          isActive: data.isActive ?? true,
          status: data.status,
        },
      });

      await tx.packagePricing.create({
        data: {
          packageId: pkg.id,
          adultPrice: data.pricing.adultPrice,
          childPrice: data.pricing.childPrice,
          infantPrice: data.pricing.infantPrice,
          currency: data.pricing.currency,
          discountPrice: data.pricing.offerPrice,
        },
      });

      if (data.availability && data.availability.length > 0) {
        await tx.packageAvailability.createMany({
          data: data.availability.map((avail) => ({
            packageId: pkg.id,
            availableFrom: new Date(avail.availableFrom),
            availableUntil: new Date(avail.availableUntil),
            seatsAvailable: avail.seatsAvailable,
            bookingStatus: avail.bookingStatus,
          })),
        });
      }

      if (data.images && data.images.length > 0) {
        await tx.packageGallery.createMany({
          data: data.images.map((img) => ({
            packageId: pkg.id,
            url: img.url,
            isCover: img.isCover,
            order: img.order,
          })),
        });
      }

      return tx.package.findUnique({
        where: { id: pkg.id },
        include: {
          category: true,
          destination: {
            include: {
              country: true,
              city: true,
            },
          },
          pricing: true,
          availability: true,
          images: true,
        },
      });
    });
  }

  async updatePackage(id: string, data: UpdatePackageDto) {
    return this.prisma.client.$transaction(async (tx) => {
      // Update package basic fields
      await tx.package.update({
        where: { id },
        data: {
          name: data.name,
          code: data.code,
          categoryId: data.categoryId,
          destinationId: data.destinationId,
          durationDays: data.durationDays,
          durationNights: data.durationNights,
          description: data.description,
          packageType: data.packageType,
          isFeatured: data.isFeatured,
          isActive: data.isActive,
          status: data.status,
        },
      });

      // Update pricing if present
      if (data.pricing) {
        await tx.packagePricing.upsert({
          where: { packageId: id },
          update: {
            adultPrice: data.pricing.adultPrice,
            childPrice: data.pricing.childPrice,
            infantPrice: data.pricing.infantPrice,
            currency: data.pricing.currency,
            discountPrice: data.pricing.offerPrice,
          },
          create: {
            packageId: id,
            adultPrice: data.pricing.adultPrice,
            childPrice: data.pricing.childPrice,
            infantPrice: data.pricing.infantPrice,
            currency: data.pricing.currency,
            discountPrice: data.pricing.offerPrice,
          },
        });
      }

      // Update availability if provided
      if (data.availability) {
        await tx.packageAvailability.deleteMany({
          where: { packageId: id },
        });

        if (data.availability.length > 0) {
          await tx.packageAvailability.createMany({
            data: data.availability.map((avail) => ({
              packageId: id,
              availableFrom: new Date(avail.availableFrom),
              availableUntil: new Date(avail.availableUntil),
              seatsAvailable: avail.seatsAvailable,
              bookingStatus: avail.bookingStatus,
            })),
          });
        }
      }

      // Update images if provided
      if (data.images) {
        await tx.packageGallery.deleteMany({
          where: { packageId: id },
        });

        if (data.images.length > 0) {
          await tx.packageGallery.createMany({
            data: data.images.map((img) => ({
              packageId: id,
              url: img.url,
              isCover: img.isCover,
              order: img.order,
            })),
          });
        }
      }

      return tx.package.findUnique({
        where: { id },
        include: {
          category: true,
          destination: {
            include: {
              country: true,
              city: true,
            },
          },
          pricing: true,
          availability: true,
          images: true,
        },
      });
    });
  }

  async deletePackage(id: string): Promise<Package> {
    return this.prisma.client.package.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
    });
  }
}
