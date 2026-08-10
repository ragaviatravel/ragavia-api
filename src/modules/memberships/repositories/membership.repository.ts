import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  Membership,
  MembershipStatus,
  MembershipHistory,
  QRScanLog,
  Prisma,
} from '../../../common/database';

@Injectable()
export class MembershipRepository {
  constructor(private prisma: PrismaService) {}

  async create(data: {
    membershipNumber: string;
    customerId: string;
    bookingId: string;
    packageId: string;
    qrCode: string;
    issueDate: Date;
    expiryDate: Date;
    status: MembershipStatus;
  }): Promise<Membership> {
    return this.prisma.client.$transaction(async (tx) => {
      // 1. Create membership
      const membership = await tx.membership.create({
        data: {
          membershipNumber: data.membershipNumber,
          customerId: data.customerId,
          bookingId: data.bookingId,
          packageId: data.packageId,
          qrCode: data.qrCode,
          issueDate: data.issueDate,
          expiryDate: data.expiryDate,
          status: data.status,
        },
      });

      // 2. Create initial history log
      await tx.membershipHistory.create({
        data: {
          membershipId: membership.id,
          status: data.status,
          action: 'MEMBERSHIP_CREATED',
          notes: 'Pass generated automatically following payment confirmation.',
        },
      });

      return membership;
    });
  }

  async findById(id: string): Promise<Membership | null> {
    return this.prisma.client.membership.findFirst({
      where: { id, deletedAt: null },
      include: {
        customer: {
          select: {
            id: true,
            email: true,
            customerProfile: true,
          },
        },
        booking: {
          include: {
            price: true,
          },
        },
        package: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
        qrScanLogs: {
          orderBy: { scanTime: 'desc' },
        },
      },
    });
  }

  async findByMembershipNumber(membershipNumber: string): Promise<Membership | null> {
    return this.prisma.client.membership.findFirst({
      where: { membershipNumber, deletedAt: null },
      include: {
        customer: {
          select: {
            id: true,
            email: true,
          },
        },
        booking: true,
        package: true,
      },
    });
  }

  async findByBookingId(bookingId: string): Promise<Membership | null> {
    return this.prisma.client.membership.findFirst({
      where: { bookingId, deletedAt: null },
      include: {
        package: true,
        booking: true,
      },
    });
  }

  async findByCustomer(customerId: string): Promise<Membership[]> {
    return this.prisma.client.membership.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            travelDate: true,
            status: true,
            paymentStatus: true,
            adultCount: true,
            childCount: true,
            infantCount: true,
          },
        },
        package: true,
      },
    });
  }

  async updateStatus(
    id: string,
    status: MembershipStatus,
    action: string,
    notes?: string,
    performedById?: string
  ): Promise<Membership> {
    return this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.membership.update({
        where: { id },
        data: { status },
      });

      await tx.membershipHistory.create({
        data: {
          membershipId: id,
          status,
          action,
          notes,
          performedById,
        },
      });

      return tx.membership.findUnique({
        where: { id },
        include: {
          customer: {
            select: {
              id: true,
              email: true,
            },
          },
          booking: true,
          package: true,
          history: {
            orderBy: { createdAt: 'desc' },
          },
        },
      }) as any;
    });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: MembershipStatus;
  }) {
    const where: Prisma.MembershipWhereInput = {
      deletedAt: null,
      ...(params.status && { status: params.status }),
      ...(params.search && {
        OR: [
          { membershipNumber: { contains: params.search, mode: 'insensitive' } },
          {
            customer: {
              email: { contains: params.search, mode: 'insensitive' },
            },
          },
          {
            booking: {
              bookingNumber: { contains: params.search, mode: 'insensitive' },
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.membership.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              email: true,
            },
          },
          booking: {
            select: {
              bookingNumber: true,
            },
          },
          package: {
            select: {
              name: true,
            },
          },
        },
      }),
      this.prisma.client.membership.count({ where }),
    ]);

    return { data, total };
  }

  async createScanLog(data: {
    membershipId: string;
    scannedById?: string;
    status: 'SUCCESS' | 'FAILED';
    notes?: string;
  }): Promise<QRScanLog> {
    return this.prisma.client.qRScanLog.create({
      data: {
        membershipId: data.membershipId,
        scannedById: data.scannedById,
        status: data.status,
        notes: data.notes,
      },
    });
  }
}
