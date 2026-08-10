import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  B2BProfile,
  CustomerProfile,
  Booking,
  AgentCommission,
  CommissionSettlement,
  Prisma,
} from '../../../common/database';

@Injectable()
export class AgentRepository {
  constructor(private prisma: PrismaService) {}

  async findProfileByUserId(userId: string): Promise<B2BProfile | null> {
    return this.prisma.client.b2BProfile.findFirst({
      where: { userId, deletedAt: null },
    });
  }

  async findProfileById(id: string): Promise<B2BProfile | null> {
    return this.prisma.client.b2BProfile.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async createCustomer(data: {
    email: string;
    phoneNumber?: string;
    agentId: string;
    passwordHash: string;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      // 1. Create User (no firstName/lastName in schema)
      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          isActive: true,
        },
      });

      // 2. Add Customer role
      const customerRole = await tx.role.findFirst({
        where: { name: 'CUSTOMER' },
      });

      if (customerRole) {
        await tx.userRole.create({
          data: {
            userId: user.id,
            roleId: customerRole.id,
          },
        });
      }

      // 3. Create CustomerProfile linked to B2B Agent
      const profile = await tx.customerProfile.create({
        data: {
          userId: user.id,
          phoneNumber: data.phoneNumber,
          agentId: data.agentId,
          membershipTier: 'BRONZE',
        },
      });

      return { user, profile };
    });
  }

  async updateCustomer(
    customerId: string,
    agentId: string,
    data: { phoneNumber?: string }
  ) {
    const profile = await this.prisma.client.customerProfile.findFirst({
      where: { id: customerId, agentId, deletedAt: null },
    });

    if (!profile) return null;

    const updatedProfile = await this.prisma.client.customerProfile.update({
      where: { id: customerId },
      data: {
        phoneNumber: data.phoneNumber,
      },
      include: {
        user: {
          select: {
            email: true,
          },
        },
      },
    });

    return updatedProfile;
  }

  async findCustomers(params: {
    agentId: string;
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const where: Prisma.CustomerProfileWhereInput = {
      agentId: params.agentId,
      deletedAt: null,
      ...(params.search && {
        OR: [
          {
            user: {
              email: { contains: params.search, mode: 'insensitive' },
            },
          },
          {
            phoneNumber: { contains: params.search, mode: 'insensitive' },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.customerProfile.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              email: true,
            },
          },
        },
      }),
      this.prisma.client.customerProfile.count({ where }),
    ]);

    return { data, total };
  }

  async findCustomerById(customerId: string, agentId: string) {
    return this.prisma.client.customerProfile.findFirst({
      where: { id: customerId, agentId, deletedAt: null },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }

  async findBookings(params: {
    agentId: string;
    skip?: number;
    take?: number;
    search?: string;
  }) {
    const where: Prisma.BookingWhereInput = {
      agentId: params.agentId,
      deletedAt: null,
      ...(params.search && {
        OR: [
          {
            bookingNumber: { contains: params.search, mode: 'insensitive' },
          },
          {
            customer: {
              email: { contains: params.search, mode: 'insensitive' },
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
          package: {
            select: {
              name: true,
            },
          },
          customer: {
            select: {
              email: true,
            },
          },
        },
      }),
      this.prisma.client.booking.count({ where }),
    ]);

    return { data, total };
  }

  async createCommission(data: {
    bookingId: string;
    agentId: string;
    rate: number;
    amount: number;
    calculationType: string;
    notes?: string;
  }): Promise<AgentCommission> {
    return this.prisma.client.agentCommission.create({
      data: {
        bookingId: data.bookingId,
        agentId: data.agentId,
        rate: new Prisma.Decimal(data.rate),
        amount: new Prisma.Decimal(data.amount),
        calculationType: data.calculationType,
        notes: data.notes,
        status: 'PENDING',
      },
    });
  }

  async findCommissions(params: {
    agentId?: string;
    skip?: number;
    take?: number;
    status?: string;
  }) {
    const where: Prisma.AgentCommissionWhereInput = {
      deletedAt: null,
      ...(params.agentId && { agentId: params.agentId }),
      ...(params.status && { status: params.status }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.agentCommission.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          booking: {
            select: {
              bookingNumber: true,
              createdAt: true,
            },
          },
          agent: {
            select: {
              companyName: true,
            },
          },
        },
      }),
      this.prisma.client.agentCommission.count({ where }),
    ]);

    return { data, total };
  }

  async findSettlements(params: {
    agentId?: string;
    skip?: number;
    take?: number;
  }) {
    const where: Prisma.CommissionSettlementWhereInput = {
      deletedAt: null,
      ...(params.agentId && { agentId: params.agentId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.commissionSettlement.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          agent: {
            select: {
              companyName: true,
            },
          },
        },
      }),
      this.prisma.client.commissionSettlement.count({ where }),
    ]);

    return { data, total };
  }

  async createSettlement(data: {
    agentId: string;
    settlementNumber: string;
    totalAmount: number;
    paymentMethod: string;
    notes?: string;
    commissionIds: string[];
  }): Promise<CommissionSettlement> {
    return this.prisma.client.$transaction(async (tx) => {
      const settlement = await tx.commissionSettlement.create({
        data: {
          agentId: data.agentId,
          settlementNumber: data.settlementNumber,
          totalAmount: new Prisma.Decimal(data.totalAmount),
          paymentMethod: data.paymentMethod,
          status: 'PENDING',
          notes: data.notes,
        },
      });

      // Link and approve commissions
      await tx.agentCommission.updateMany({
        where: {
          id: { in: data.commissionIds },
          agentId: data.agentId,
        },
        data: {
          settlementId: settlement.id,
          status: 'APPROVED',
        },
      });

      return settlement;
    });
  }

  async updateSettlementStatus(settlementId: string, status: string) {
    return this.prisma.client.$transaction(async (tx) => {
      const settlement = await tx.commissionSettlement.update({
        where: { id: settlementId },
        data: {
          status,
          ...(status === 'PAID' && { processedAt: new Date() }),
        },
      });

      if (status === 'PAID') {
        // Also update linked commissions to PAID
        await tx.agentCommission.updateMany({
          where: { settlementId },
          data: { status: 'PAID' },
        });
      }

      return settlement;
    });
  }

  async updateCommissionStatus(commissionId: string, status: string) {
    return this.prisma.client.agentCommission.update({
      where: { id: commissionId },
      data: { status },
    });
  }

  async logActivity(agentId: string, action: string, details?: string) {
    return this.prisma.client.agentActivityLog.create({
      data: {
        agentId,
        action,
        details,
      },
    });
  }

  async getDashboardMetrics(agentId: string) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const firstDayOfMonth = new Date();
    firstDayOfMonth.setDate(1);
    firstDayOfMonth.setHours(0, 0, 0, 0);

    const [
      todayCount,
      monthlyCount,
      pendingPayments,
      confirmedBookings,
      pendingCommissionsSum,
      approvedCommissionsSum,
      paidCommissionsSum,
    ] = await Promise.all([
      this.prisma.client.booking.count({
        where: { agentId, createdAt: { gte: todayStart }, deletedAt: null },
      }),
      this.prisma.client.booking.count({
        where: { agentId, createdAt: { gte: firstDayOfMonth }, deletedAt: null },
      }),
      this.prisma.client.booking.count({
        where: { agentId, status: 'PENDING_PAYMENT', deletedAt: null },
      }),
      this.prisma.client.booking.count({
        where: { agentId, status: 'CONFIRMED', deletedAt: null },
      }),
      this.prisma.client.agentCommission.aggregate({
        _sum: { amount: true },
        where: { agentId, status: 'PENDING', deletedAt: null },
      }),
      this.prisma.client.agentCommission.aggregate({
        _sum: { amount: true },
        where: { agentId, status: 'APPROVED', deletedAt: null },
      }),
      this.prisma.client.agentCommission.aggregate({
        _sum: { amount: true },
        where: { agentId, status: 'PAID', deletedAt: null },
      }),
    ]);

    const totalPending = Number(pendingCommissionsSum._sum.amount || 0) + Number(approvedCommissionsSum._sum.amount || 0);
    const totalPaid = Number(paidCommissionsSum._sum.amount || 0);

    const profile = await this.prisma.client.b2BProfile.findUnique({
      where: { id: agentId },
    });

    return {
      todayBookings: todayCount,
      monthlyBookings: monthlyCount,
      pendingPayments,
      confirmedBookings,
      totalCommission: totalPending + totalPaid,
      pendingCommission: totalPending,
      paidCommission: totalPaid,
      creditLimit: profile ? Number(profile.creditLimit) : 0,
      creditBalance: profile ? Number(profile.creditBalance) : 0,
      commissionRate: profile ? Number(profile.commissionRate) : 10.00,
      companyName: profile ? profile.companyName : 'ABC Travels',
    };
  }

  async findAllAgents() {
    return this.prisma.client.b2BProfile.findMany({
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

  async updateAgentStatus(id: string, status: 'ACTIVE' | 'SUSPENDED') {
    return this.prisma.client.b2BProfile.update({
      where: { id },
      data: { status },
    });
  }

  async deleteAgent(id: string) {
    return this.prisma.client.b2BProfile.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
