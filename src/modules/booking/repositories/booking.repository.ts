import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  Booking,
  BookingState,
  PaymentStatus,
  Prisma,
} from '../../../common/database';

@Injectable()
export class BookingRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    bookingNumber: string;
    packageId: string;
    customerId: string;
    travelDate: Date;
    adultCount: number;
    childCount: number;
    infantCount: number;
    notes?: string;
    travellers: {
      fullName: string;
      dateOfBirth: Date;
      gender: string;
      passportNumber?: string;
      nationality?: string;
      contactNumber?: string;
      email?: string;
    }[];
    price: {
      packageTotal: number;
      adultCost: number;
      childCost: number;
      infantCost: number;
      taxes: number;
      discounts: number;
      grandTotal: number;
    };
  }): Promise<Booking> {
    return this.prisma.client.$transaction(async (tx) => {
      // Create primary Booking record
      const booking = await tx.booking.create({
        data: {
          bookingNumber: data.bookingNumber,
          packageId: data.packageId,
          customerId: data.customerId,
          travelDate: data.travelDate,
          adultCount: data.adultCount,
          childCount: data.childCount,
          infantCount: data.infantCount,
          notes: data.notes,
          status: BookingState.PENDING_PAYMENT, // default workflow status after creation
          paymentStatus: PaymentStatus.PENDING,
        },
      });

      // Create Booking Traveller profiles
      if (data.travellers && data.travellers.length > 0) {
        await tx.bookingTraveller.createMany({
          data: data.travellers.map((traveller) => ({
            bookingId: booking.id,
            fullName: traveller.fullName,
            dateOfBirth: traveller.dateOfBirth,
            gender: traveller.gender,
            passportNumber: traveller.passportNumber,
            nationality: traveller.nationality,
            contactNumber: traveller.contactNumber,
            email: traveller.email,
          })),
        });
      }

      // Create Booking Price Snapshot
      await tx.bookingPrice.create({
        data: {
          bookingId: booking.id,
          packageTotal: new Prisma.Decimal(data.price.packageTotal),
          adultCost: new Prisma.Decimal(data.price.adultCost),
          childCost: new Prisma.Decimal(data.price.childCost),
          infantCost: new Prisma.Decimal(data.price.infantCost),
          taxes: new Prisma.Decimal(data.price.taxes),
          discounts: new Prisma.Decimal(data.price.discounts),
          grandTotal: new Prisma.Decimal(data.price.grandTotal),
        },
      });

      // Create initial Booking History log
      await tx.bookingHistory.create({
        data: {
          bookingId: booking.id,
          status: BookingState.PENDING_PAYMENT,
          paymentStatus: PaymentStatus.PENDING,
          action: 'BOOKING_CREATED',
          notes: 'Booking created. Awaiting payment.',
          performedById: data.customerId,
        },
      });

      // Fetch completed record
      return tx.booking.findUnique({
        where: { id: booking.id },
        include: {
          package: true,
          travellers: true,
          price: true,
          history: { orderBy: { createdAt: 'desc' } },
        },
      }) as any;
    }) as any;
  }

  async findById(id: string): Promise<Booking | null> {
    return this.prisma.client.booking.findFirst({
      where: { id, deletedAt: null },
      include: {
        package: {
          include: {
            destination: {
              include: {
                country: true,
                city: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            email: true,
          },
        },
        travellers: {
          where: { deletedAt: null },
        },
        price: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }) as any;
  }

  async findByBookingNumber(bookingNumber: string): Promise<Booking | null> {
    return this.prisma.client.booking.findFirst({
      where: { bookingNumber, deletedAt: null },
      include: {
        package: {
          include: {
            destination: {
              include: {
                country: true,
                city: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            email: true,
          },
        },
        travellers: {
          where: { deletedAt: null },
        },
        price: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }) as any;
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: BookingState;
    paymentStatus?: PaymentStatus;
    packageId?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.BookingWhereInput = {
      deletedAt: null,
      ...(params.status && { status: params.status }),
      ...(params.paymentStatus && { paymentStatus: params.paymentStatus }),
      ...(params.packageId && { packageId: params.packageId }),
      ...(params.search && {
        OR: [
          { bookingNumber: { contains: params.search, mode: 'insensitive' } },
          { notes: { contains: params.search, mode: 'insensitive' } },
          {
            package: {
              name: { contains: params.search, mode: 'insensitive' },
            },
          },
          {
            customer: {
              email: { contains: params.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };

    const orderBy: Prisma.BookingOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'desc' }
      : { createdAt: 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.client.booking.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy,
        include: {
          package: true,
          customer: {
            select: {
              id: true,
              email: true,
            },
          },
          price: true,
        },
      }),
      this.prisma.client.booking.count({ where }),
    ]);

    return { data, total };
  }

  async findByCustomer(params: {
    customerId: string;
    skip?: number;
    take?: number;
    status?: BookingState;
    search?: string;
  }) {
    const where: Prisma.BookingWhereInput = {
      customerId: params.customerId,
      deletedAt: null,
      ...(params.status && { status: params.status }),
      ...(params.search && {
        OR: [
          { bookingNumber: { contains: params.search, mode: 'insensitive' } },
          {
            package: {
              name: { contains: params.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.booking.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          package: true,
          price: true,
        },
      }),
      this.prisma.client.booking.count({ where }),
    ]);

    return { data, total };
  }

  async updateStatus(
    id: string,
    data: {
      status?: BookingState;
      paymentStatus?: PaymentStatus;
      notes?: string;
      performedById?: string;
    }
  ): Promise<Booking> {
    return this.prisma.client.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id },
      });

      if (!current) {
        throw new Error(`Booking ${id} not found`);
      }

      const updated = await tx.booking.update({
        where: { id },
        data: {
          ...(data.status && { status: data.status }),
          ...(data.paymentStatus && { paymentStatus: data.paymentStatus }),
        },
      });

      // Log status transitions in Booking History
      await tx.bookingHistory.create({
        data: {
          bookingId: id,
          status: updated.status,
          paymentStatus: updated.paymentStatus,
          action: 'STATUS_UPDATED',
          notes: data.notes || `Booking status updated to ${updated.status}. Payment: ${updated.paymentStatus}`,
          performedById: data.performedById,
        },
      });

      return tx.booking.findUnique({
        where: { id },
        include: {
          package: true,
          travellers: true,
          price: true,
          history: { orderBy: { createdAt: 'desc' } },
        },
      }) as any;
    }) as any;
  }

  async softDelete(id: string): Promise<Booking> {
    return this.prisma.client.booking.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
