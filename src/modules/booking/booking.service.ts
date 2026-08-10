import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BookingRepository } from './repositories/booking.repository';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { BookingState, PaymentStatus, PackageStatus, Prisma } from '../../common/database';

@Injectable()
export class BookingService {
  constructor(
    private prisma: PrismaService,
    private bookingRepo: BookingRepository
  ) {}

  async createBooking(customerId: string, dto: CreateBookingDto) {
    const travelDate = new Date(dto.travelDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (travelDate < today) {
      throw new BadRequestException('Travel date cannot be in the past');
    }

    const totalPassengerCount = dto.adultCount + dto.childCount + dto.infantCount;
    if (dto.travellers.length !== totalPassengerCount) {
      throw new BadRequestException(
        `Number of traveller details (${dto.travellers.length}) does not match total passenger count (${totalPassengerCount})`
      );
    }

    return this.prisma.client.$transaction(async (tx) => {
      // 1. Validate package exists and is published
      const pkg = await tx.package.findFirst({
        where: { id: dto.packageId, deletedAt: null },
        include: {
          pricing: true,
          availability: {
            where: { deletedAt: null },
          },
        },
      });

      if (!pkg) {
        throw new NotFoundException(`Package with ID ${dto.packageId} not found`);
      }
      if (pkg.status !== PackageStatus.PUBLISHED) {
        throw new BadRequestException('Selected package is not currently published for bookings');
      }

      // 2. Validate travel date falls within availability windows
      const availability = pkg.availability.find((avail) => {
        const from = new Date(avail.availableFrom);
        const until = new Date(avail.availableUntil);
        return (
          travelDate >= from &&
          travelDate <= until &&
          avail.bookingStatus === 'OPEN'
        );
      });

      if (!availability) {
        throw new BadRequestException(
          'Travel date does not fall within any open availability periods for this package'
        );
      }

      // 3. Verify seat availability (infants do not require individual seats)
      const seatsNeeded = dto.adultCount + dto.childCount;
      if (availability.seatsAvailable < seatsNeeded) {
        throw new BadRequestException(
          `Not enough seats available. Needed: ${seatsNeeded}, Available: ${availability.seatsAvailable}`
        );
      }

      // 4. Prevent duplicate bookings (non-cancelled booking for same customer, package, and date)
      const duplicate = await tx.booking.findFirst({
        where: {
          customerId,
          packageId: dto.packageId,
          travelDate,
          status: { not: BookingState.CANCELLED },
          deletedAt: null,
        },
      });

      if (duplicate) {
        throw new ConflictException(
          'You already have an active booking for this package on the selected date'
        );
      }

      // 5. Calculate Pricing Snapshot
      if (!pkg.pricing) {
        throw new BadRequestException('Selected package does not have active pricing information');
      }

      const adultPrice = Number(pkg.pricing.adultPrice);
      const childPrice = Number(pkg.pricing.childPrice);
      const infantPrice = Number(pkg.pricing.infantPrice);
      const discountPrice = pkg.pricing.discountPrice ? Number(pkg.pricing.discountPrice) : null;
      const taxPercent = pkg.pricing.tax ? Number(pkg.pricing.tax) : 0;

      const adultCost = (discountPrice !== null ? discountPrice : adultPrice) * dto.adultCount;
      const childCost = childPrice * dto.childCount;
      const infantCost = infantPrice * dto.infantCount;

      const packageTotal = (adultPrice * dto.adultCount) + (childPrice * dto.childCount) + (infantPrice * dto.infantCount);
      const discounts = discountPrice !== null ? (adultPrice - discountPrice) * dto.adultCount : 0;
      const subtotal = packageTotal - discounts;
      const taxes = subtotal * (taxPercent / 100);
      const grandTotal = subtotal + taxes;

      // 6. Generate secure human-readable Booking Number (RAG-YYMMDD-XXXX)
      let bookingNumber = '';
      let isUnique = false;
      while (!isUnique) {
        const year = String(travelDate.getFullYear()).slice(-2);
        const month = String(travelDate.getMonth() + 1).padStart(2, '0');
        const day = String(travelDate.getDate()).padStart(2, '0');
        const rand = String(Math.floor(1000 + Math.random() * 9000));
        bookingNumber = `RAG-${year}${month}${day}-${rand}`;

        const existing = await tx.booking.findUnique({
          where: { bookingNumber },
        });
        if (!existing) {
          isUnique = true;
        }
      }

      // 7. Decrement seats available in PackageAvailability
      await tx.packageAvailability.update({
        where: { id: availability.id },
        data: {
          seatsAvailable: availability.seatsAvailable - seatsNeeded,
          ...(availability.seatsAvailable - seatsNeeded === 0 && {
            bookingStatus: 'FULL',
          }),
        },
      });

      // 8. Create booking structure
      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          packageId: dto.packageId,
          customerId,
          travelDate,
          adultCount: dto.adultCount,
          childCount: dto.childCount,
          infantCount: dto.infantCount,
          notes: dto.notes,
          status: BookingState.PENDING_PAYMENT,
          paymentStatus: PaymentStatus.PENDING,
        },
      });

      // Create travellers
      await tx.bookingTraveller.createMany({
        data: dto.travellers.map((traveller) => ({
          bookingId: booking.id,
          fullName: traveller.fullName,
          dateOfBirth: new Date(traveller.dateOfBirth),
          gender: traveller.gender,
          passportNumber: traveller.passportNumber,
          nationality: traveller.nationality,
          contactNumber: traveller.contactNumber,
          email: traveller.email,
        })),
      });

      // Create pricing snapshot
      await tx.bookingPrice.create({
        data: {
          bookingId: booking.id,
          packageTotal,
          adultCost,
          childCost,
          infantCost,
          taxes,
          discounts,
          grandTotal,
        },
      });

      // Create history log
      await tx.bookingHistory.create({
        data: {
          bookingId: booking.id,
          status: BookingState.PENDING_PAYMENT,
          paymentStatus: PaymentStatus.PENDING,
          action: 'BOOKING_CREATED',
          notes: 'Booking successfully generated. Awaiting payment processing.',
          performedById: customerId,
        },
      });

      // Fetch populated booking
      return tx.booking.findUnique({
        where: { id: booking.id },
        include: {
          package: true,
          travellers: true,
          price: true,
          history: { orderBy: { createdAt: 'desc' } },
        },
      });
    });
  }

  async getBookingDetails(bookingId: string, requestUser: { userId: string; roles: string[] }) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found`);
    }

    const isAdmin = requestUser.roles.includes('ADMIN') || requestUser.roles.includes('SUPER_ADMIN');
    if (!isAdmin && booking.customerId !== requestUser.userId) {
      throw new BadRequestException('You do not have access to view this booking');
    }

    return booking;
  }

  async getBookingByNumber(bookingNumber: string, requestUser: { userId: string; roles: string[] }) {
    const booking = await this.bookingRepo.findByBookingNumber(bookingNumber);
    if (!booking) {
      throw new NotFoundException(`Booking with booking number ${bookingNumber} not found`);
    }

    const isAdmin = requestUser.roles.includes('ADMIN') || requestUser.roles.includes('SUPER_ADMIN');
    if (!isAdmin && booking.customerId !== requestUser.userId) {
      throw new BadRequestException('You do not have access to view this booking');
    }

    return booking;
  }

  async listCustomerBookings(
    customerId: string,
    query: { page?: number; limit?: number; status?: BookingState; search?: string }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const { data, total } = await this.bookingRepo.findByCustomer({
      customerId,
      skip,
      take: limit,
      status: query.status,
      search: query.search,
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

  async listAdminBookings(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: BookingState;
    paymentStatus?: PaymentStatus;
    packageId?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const { data, total } = await this.bookingRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      status: query.status,
      paymentStatus: query.paymentStatus,
      packageId: query.packageId,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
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

  async updateBookingStatus(
    bookingId: string,
    dto: UpdateBookingStatusDto,
    performedByUserId: string
  ) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundException(`Booking ${bookingId} not found`);
    }

    // Business rule: If booking is cancelled, revert seats. If status is being updated FROM Cancelled TO Confirmed, decrement again.
    // However, since only Admins do this, let's make sure it handles seat count reversions appropriately:
    return this.prisma.client.$transaction(async (tx) => {
      const dbBooking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { package: { include: { availability: true } } },
      });

      if (!dbBooking) {
        throw new NotFoundException('Booking not found in transaction context');
      }

      // Revert seats if status is changing TO Cancelled
      if (dto.status === BookingState.CANCELLED && dbBooking.status !== BookingState.CANCELLED) {
        await this.revertSeats(tx, dbBooking);
      }

      // Re-decrement seats if status was Cancelled and is changing BACK to something active
      if (
        dto.status &&
        dto.status !== BookingState.CANCELLED &&
        dbBooking.status === BookingState.CANCELLED
      ) {
        await this.decrementSeatsForBooking(tx, dbBooking);
      }

      return this.bookingRepo.updateStatus(bookingId, {
        status: dto.status,
        paymentStatus: dto.paymentStatus,
        notes: dto.notes,
        performedById: performedByUserId,
      });
    });
  }

  async cancelBooking(bookingId: string, requestUser: { userId: string; roles: string[] }, notes?: string) {
    const booking = await this.bookingRepo.findById(bookingId);
    if (!booking) {
      throw new NotFoundException(`Booking ${bookingId} not found`);
    }

    const isAdmin = requestUser.roles.includes('ADMIN') || requestUser.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      if (booking.customerId !== requestUser.userId) {
        throw new BadRequestException('You do not have permission to cancel this booking');
      }
      if (booking.status === BookingState.CONFIRMED || booking.status === BookingState.COMPLETED) {
        throw new BadRequestException(
          'Customer cannot cancel a booking once it is Confirmed or Completed. Please contact admin.'
        );
      }
    }

    if (booking.status === BookingState.CANCELLED) {
      return booking; // already cancelled
    }

    return this.prisma.client.$transaction(async (tx) => {
      const dbBooking = await tx.booking.findUnique({
        where: { id: bookingId },
      });

      if (!dbBooking) throw new NotFoundException('Booking not found');

      if (dbBooking.status !== BookingState.CANCELLED) {
        await this.revertSeats(tx, dbBooking);
      }

      return this.bookingRepo.updateStatus(bookingId, {
        status: BookingState.CANCELLED,
        paymentStatus: PaymentStatus.PENDING,
        notes: notes || 'Booking cancelled by user request.',
        performedById: requestUser.userId,
      });
    });
  }

  // ========================= PRIVATE HELPER METHODS =========================

  private async revertSeats(tx: Prisma.TransactionClient, booking: any) {
    const seatsToReturn = booking.adultCount + booking.childCount;
    const travelDate = new Date(booking.travelDate);

    // Find the availability period
    const avail = await tx.packageAvailability.findFirst({
      where: {
        packageId: booking.packageId,
        availableFrom: { lte: travelDate },
        availableUntil: { gte: travelDate },
        deletedAt: null,
      },
    });

    if (avail) {
      await tx.packageAvailability.update({
        where: { id: avail.id },
        data: {
          seatsAvailable: avail.seatsAvailable + seatsToReturn,
          bookingStatus: 'OPEN', // Reopening if it was full
        },
      });
    }
  }

  private async decrementSeatsForBooking(tx: Prisma.TransactionClient, booking: any) {
    const seatsToTake = booking.adultCount + booking.childCount;
    const travelDate = new Date(booking.travelDate);

    const avail = await tx.packageAvailability.findFirst({
      where: {
        packageId: booking.packageId,
        availableFrom: { lte: travelDate },
        availableUntil: { gte: travelDate },
        deletedAt: null,
      },
    });

    if (!avail) {
      throw new BadRequestException('No departure availability window found for this travel date.');
    }

    if (avail.seatsAvailable < seatsToTake) {
      throw new BadRequestException(
        `Not enough seats available to re-confirm. Needed: ${seatsToTake}, Available: ${avail.seatsAvailable}`
      );
    }

    await tx.packageAvailability.update({
      where: { id: avail.id },
      data: {
        seatsAvailable: avail.seatsAvailable - seatsToTake,
        ...(avail.seatsAvailable - seatsToTake === 0 && {
          bookingStatus: 'FULL',
        }),
      },
    });
  }
}
