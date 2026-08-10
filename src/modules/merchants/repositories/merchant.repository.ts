import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  MerchantProfile,
  MerchantRedemption,
  MerchantCommission,
  Prisma,
} from '../../../common/database';

@Injectable()
export class MerchantRepository {
  constructor(private prisma: PrismaService) {}

  async findProfileByUserId(userId: string): Promise<MerchantProfile | null> {
    return this.prisma.client.merchantProfile.findFirst({
      where: { userId, deletedAt: null },
    });
  }

  async findProfileById(id: string): Promise<MerchantProfile | null> {
    return this.prisma.client.merchantProfile.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async createRedemption(data: {
    membershipId: string;
    merchantId: string;
    redeemedById: string;
    billAmount: number;
    discountType: string;
    discountValue: number;
    discountAmount: number;
    finalAmount: number;
    notes?: string;
    commissionRate: number;
    commissionAmount: number;
  }): Promise<MerchantRedemption> {
    return this.prisma.client.$transaction(async (tx) => {
      // 1. Create redemption log
      const redemption = await tx.merchantRedemption.create({
        data: {
          membershipId: data.membershipId,
          merchantId: data.merchantId,
          redeemedById: data.redeemedById,
          billAmount: new Prisma.Decimal(data.billAmount),
          discountType: data.discountType,
          discountValue: new Prisma.Decimal(data.discountValue),
          discountAmount: new Prisma.Decimal(data.discountAmount),
          finalAmount: new Prisma.Decimal(data.finalAmount),
          notes: data.notes,
        },
      });

      // 2. Create commission record
      await tx.merchantCommission.create({
        data: {
          redemptionId: redemption.id,
          merchantId: data.merchantId,
          rate: new Prisma.Decimal(data.commissionRate),
          amount: new Prisma.Decimal(data.commissionAmount),
          status: 'PENDING',
        },
      });

      return redemption;
    });
  }

  async checkDuplicateRedemptionToday(membershipId: string, merchantId: string): Promise<boolean> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const count = await this.prisma.client.merchantRedemption.count({
      where: {
        membershipId,
        merchantId,
        createdAt: {
          gte: todayStart,
        },
        deletedAt: null,
      },
    });

    return count > 0;
  }

  async getDashboardMetrics(merchantId: string) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Run queries in parallel
    const [
      todayCount,
      totalCustomers,
      discountsResult,
      commissionsResult,
      recentActivity,
    ] = await Promise.all([
      // Today redemptions count
      this.prisma.client.merchantRedemption.count({
        where: { merchantId, createdAt: { gte: todayStart }, deletedAt: null },
      }),
      // Total customers served (unique memberships)
      this.prisma.client.merchantRedemption.groupBy({
        by: ['membershipId'],
        where: { merchantId, deletedAt: null },
      }).then((groups) => groups.length),
      // Sum of discount amount given
      this.prisma.client.merchantRedemption.aggregate({
        _sum: {
          discountAmount: true,
        },
        where: { merchantId, deletedAt: null },
      }),
      // Sum of commission amount earned
      this.prisma.client.merchantCommission.aggregate({
        _sum: {
          amount: true,
        },
        where: { merchantId, deletedAt: null, status: 'PENDING' }, // PENDING commissions are earned but not settled/paid
      }),
      // Recent redemptions
      this.prisma.client.merchantRedemption.findMany({
        where: { merchantId, deletedAt: null },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          membership: {
            select: {
              membershipNumber: true,
              customer: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const profile = await this.prisma.client.merchantProfile.findUnique({
      where: { id: merchantId },
    });

    return {
      todayRedemptions: todayCount,
      totalCustomersServed: totalCustomers,
      discountAmountGiven: Number(discountsResult._sum.discountAmount || 0),
      commissionEarned: Number(commissionsResult._sum.amount || 0),
      recentActivity,
      businessName: profile ? profile.businessName : 'Unknown Shop',
      merchantType: profile ? profile.merchantType : 'GENERAL',
    };
  }

  async findRedemptions(params: {
    merchantId?: string;
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const where: Prisma.MerchantRedemptionWhereInput = {
      deletedAt: null,
      ...(params.merchantId && { merchantId: params.merchantId }),
      ...(params.search && {
        OR: [
          {
            membership: {
              membershipNumber: { contains: params.search, mode: 'insensitive' },
            },
          },
          {
            membership: {
              customer: {
                email: { contains: params.search, mode: 'insensitive' },
              },
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.merchantRedemption.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          membership: {
            select: {
              membershipNumber: true,
              customer: {
                select: {
                  email: true,
                },
              },
              package: {
                select: {
                  name: true,
                },
              },
            },
          },
          merchant: {
            select: {
              businessName: true,
            },
          },
        },
      }),
      this.prisma.client.merchantRedemption.count({ where }),
    ]);

    return { data, total };
  }

  async findCommissions(params: {
    merchantId?: string;
    skip?: number;
    take?: number;
  }) {
    const where: Prisma.MerchantCommissionWhereInput = {
      deletedAt: null,
      ...(params.merchantId && { merchantId: params.merchantId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.merchantCommission.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          redemption: {
            include: {
              membership: {
                select: {
                  membershipNumber: true,
                },
              },
            },
          },
          merchant: {
            select: {
              businessName: true,
            },
          },
        },
      }),
      this.prisma.client.merchantCommission.count({ where }),
    ]);

    return { data, total };
  }

  async findAllMerchants() {
    return this.prisma.client.merchantProfile.findMany({
      where: { deletedAt: null },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });
  }
}
