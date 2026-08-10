import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { AgentRepository } from './repositories/agent.repository';
import { BookingService } from '../booking/booking.service';
import { BookingRepository } from '../booking/repositories/booking.repository';
import { CreateAgentCustomerDto } from './dto/create-agent-customer.dto';
import { CreateAgentBookingDto } from './dto/create-agent-booking.dto';
import { hashValue } from '../../common/auth';
import { UserSessionPayload } from '../../common/types';
import { PrismaService } from '../database/prisma.service';
import { BookingState, PaymentStatus, Prisma, RoleType } from '../../common/database';

@Injectable()
export class AgentsService {
  private readonly defaultCommissionRate: number;
  private readonly defaultCommissionType: string;

  constructor(
    private agentRepo: AgentRepository,
    private bookingRepo: BookingRepository,
    private prisma: PrismaService,
    @Inject(forwardRef(() => BookingService))
    private bookingService: BookingService
  ) {
    this.defaultCommissionRate = Number(process.env.B2B_COMMISSION_RATE || '10.00'); // defaults to 10%
    this.defaultCommissionType = process.env.B2B_COMMISSION_TYPE || 'PERCENTAGE'; // PERCENTAGE or FIXED_AMOUNT
  }

  private async getAgentContext(userId: string) {
    const agent = await this.agentRepo.findProfileByUserId(userId);
    if (!agent) {
      throw new ForbiddenException('User is not authorized as a B2B travel agent');
    }
    return agent;
  }

  async getDashboard(userId: string) {
    const agent = await this.getAgentContext(userId);
    return this.agentRepo.getDashboardMetrics(agent.id);
  }

  async createCustomer(userId: string, dto: CreateAgentCustomerDto) {
    const agent = await this.getAgentContext(userId);

    // Check if customer email exists
    const existingUser = await this.prisma.client.user.findFirst({
      where: { email: dto.email, deletedAt: null },
    });
    if (existingUser) {
      throw new ConflictException(`An account with email ${dto.email} already exists`);
    }

    // Default password for customer created by B2B agent
    const tempPassword = 'B2BCustomer@2026';
    const passwordHash = await hashValue(tempPassword);

    const result = await this.agentRepo.createCustomer({
      email: dto.email,
      phoneNumber: dto.phoneNumber,
      agentId: agent.id,
      passwordHash,
    });

    await this.agentRepo.logActivity(
      agent.id,
      'CUSTOMER_CREATED',
      `Registered new B2B customer email: ${dto.email}`
    );

    return {
      id: result.profile.id,
      email: result.user.email,
      phoneNumber: result.profile.phoneNumber,
      membershipTier: result.profile.membershipTier,
      tempPassword,
    };
  }

  async updateCustomer(
    userId: string,
    customerId: string,
    dto: { phoneNumber?: string }
  ) {
    const agent = await this.getAgentContext(userId);

    const customer = await this.agentRepo.updateCustomer(customerId, agent.id, dto);
    if (!customer) {
      throw new NotFoundException(`Customer with ID ${customerId} not found or not assigned to you`);
    }

    await this.agentRepo.logActivity(
      agent.id,
      'CUSTOMER_UPDATED',
      `Updated profile for customer ID ${customerId}`
    );

    return customer;
  }

  async listCustomers(
    userId: string,
    query: { page?: number; limit?: number; search?: string }
  ) {
    const agent = await this.getAgentContext(userId);
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const result = await this.agentRepo.findCustomers({
      agentId: agent.id,
      skip,
      take: limit,
      search: query.search,
    });

    return {
      data: result.data,
      meta: {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async getCustomerDetails(userId: string, customerId: string) {
    const agent = await this.getAgentContext(userId);
    const customer = await this.agentRepo.findCustomerById(customerId, agent.id);
    if (!customer) {
      throw new NotFoundException(`Customer profile with ID ${customerId} not found`);
    }

    // Fetch booking history for this customer
    const bookings = await this.prisma.client.booking.findMany({
      where: { customerId: customer.userId, deletedAt: null },
      include: {
        package: {
          select: {
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      ...customer,
      bookings,
    };
  }

  async createBooking(userId: string, dto: CreateAgentBookingDto) {
    const agent = await this.getAgentContext(userId);

    // Verify customer belongs to agent
    const customerProfile = await this.agentRepo.findCustomerById(dto.customerId, agent.id);
    if (!customerProfile) {
      throw new NotFoundException(`Customer with ID ${dto.customerId} not found or not assigned to you`);
    }

    // Delegate to existing core BookingService using customer's user ID
    const booking = await this.bookingService.createBooking(customerProfile.userId, dto as any);

    if (!booking) {
      throw new BadRequestException('Failed to register travel booking checkout session');
    }

    // Link booking to agent B2B Profile in DB
    const updatedBooking = await this.prisma.client.booking.update({
      where: { id: booking.id },
      data: { agentId: agent.id },
      include: {
        package: { select: { name: true } },
      },
    });

    await this.agentRepo.logActivity(
      agent.id,
      'BOOKING_CREATED',
      `Created booking ${booking.bookingNumber} on behalf of customer ${customerProfile.user.email}`
    );

    return updatedBooking;
  }

  async listBookings(
    userId: string,
    query: { page?: number; limit?: number; search?: string }
  ) {
    const agent = await this.getAgentContext(userId);
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const result = await this.agentRepo.findBookings({
      agentId: agent.id,
      skip,
      take: limit,
      search: query.search,
    });

    return {
      data: result.data,
      meta: {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async getBookingDetails(userId: string, bookingId: string) {
    const agent = await this.getAgentContext(userId);
    
    // Fetch booking and ensure it belongs to this agent
    const booking = await this.prisma.client.booking.findFirst({
      where: { id: bookingId, agentId: agent.id, deletedAt: null },
      include: {
        package: {
          select: {
            name: true,
            code: true,
          },
        },
        customer: {
          select: {
            email: true,
          },
        },
        travellers: true,
        price: true,
        history: true,
        membership: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found or not associated with your agency`);
    }

    return booking;
  }

  async cancelBooking(user: UserSessionPayload, bookingId: string, notes?: string) {
    const agent = await this.getAgentContext(user.userId);

    const booking = await this.prisma.client.booking.findFirst({
      where: { id: bookingId, agentId: agent.id, deletedAt: null },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found or not associated with your agency`);
    }

    const cancelledBooking = await this.bookingService.cancelBooking(
      bookingId,
      user,
      notes || 'Cancelled by B2B agent'
    );

    await this.agentRepo.logActivity(
      agent.id,
      'BOOKING_CANCELLED',
      `Cancelled booking ${booking.bookingNumber}`
    );

    return cancelledBooking;
  }

  // Triggered automatically by PaymentsService webhook upon success
  async calculateCommission(bookingId: string) {
    const booking = (await this.bookingRepo.findById(bookingId)) as any;
    if (!booking || !booking.agentId) return;

    // Check if commission already exists
    const existing = await this.prisma.client.agentCommission.findFirst({
      where: { bookingId, deletedAt: null },
    });
    if (existing) return;

    // Compute commission values
    const grandTotal = Number(booking.price?.grandTotal || 0);
    const agentProfile = await this.prisma.client.b2BProfile.findFirst({
      where: { id: booking.agentId, deletedAt: null },
    });
    const rate = agentProfile?.commissionRate ? Number(agentProfile.commissionRate) : this.defaultCommissionRate;
    const calcType = agentProfile?.commissionRate ? 'PERCENTAGE' : this.defaultCommissionType;
    let amount = 0;

    if (calcType === 'PERCENTAGE') {
      amount = (grandTotal * rate) / 100;
    } else {
      amount = rate; // Fixed amount fee
    }

    await this.agentRepo.createCommission({
      bookingId,
      agentId: booking.agentId,
      rate,
      amount,
      calculationType: calcType,
      notes: `Auto-generated commission for booking ${booking.bookingNumber} payment success. Type: ${calcType}.`,
    });

    await this.agentRepo.logActivity(
      booking.agentId,
      'COMMISSION_CALCULATED',
      `Automated commission logged for booking ${booking.bookingNumber}. Amount: USD ${amount.toFixed(2)}`
    );
  }

  async listCommissions(
    user: UserSessionPayload,
    query: { page?: number; limit?: number; admin?: boolean; status?: string }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    const viewAsAdmin = isAdmin && query.admin === true;

    let result;
    if (viewAsAdmin) {
      result = await this.agentRepo.findCommissions({
        skip,
        take: limit,
        status: query.status,
      });
    } else {
      const agent = await this.getAgentContext(user.userId);
      result = await this.agentRepo.findCommissions({
        agentId: agent.id,
        skip,
        take: limit,
        status: query.status,
      });
    }

    return {
      data: result.data,
      meta: {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  async listSettlements(
    user: UserSessionPayload,
    query: { page?: number; limit?: number; admin?: boolean }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    const viewAsAdmin = isAdmin && query.admin === true;

    let result;
    if (viewAsAdmin) {
      result = await this.agentRepo.findSettlements({
        skip,
        take: limit,
      });
    } else {
      const agent = await this.getAgentContext(user.userId);
      result = await this.agentRepo.findSettlements({
        agentId: agent.id,
        skip,
        take: limit,
      });
    }

    return {
      data: result.data,
      meta: {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
      },
    };
  }

  // Admin approval
  async approveCommission(user: UserSessionPayload, commissionId: string) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only platform administrators can approve commissions');
    }

    const updated = await this.agentRepo.updateCommissionStatus(commissionId, 'APPROVED');
    
    await this.agentRepo.logActivity(
      updated.agentId,
      'COMMISSION_APPROVED',
      `Commission ID ${commissionId} approved by admin ${user.email}`
    );

    return updated;
  }

  // Admin packages approved commissions into a single settlement statement
  async createSettlement(
    user: UserSessionPayload,
    dto: { agentId: string; commissionIds: string[]; paymentMethod: string; notes?: string }
  ) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only platform administrators can package payouts');
    }

    // 1. Fetch B2B Profile
    const agent = await this.agentRepo.findProfileById(dto.agentId);
    if (!agent) {
      throw new NotFoundException(`B2B Agent with ID ${dto.agentId} not found`);
    }

    // 2. Fetch the target commissions and verify they are APPROVED and belong to the agent
    const commissions = await this.prisma.client.agentCommission.findMany({
      where: {
        id: { in: dto.commissionIds },
        agentId: dto.agentId,
        status: 'APPROVED',
        deletedAt: null,
      },
    });

    if (commissions.length === 0) {
      throw new BadRequestException('No approved agent commissions found for the selected IDs');
    }

    // Calculate total
    const totalAmount = commissions.reduce((sum, comm) => sum + Number(comm.amount), 0);

    // Auto-generate settlement number: SET-YYMMDD-XXXX
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const settlementNumber = `SET-${year}${month}${day}-${rand}`;

    const settlement = await this.agentRepo.createSettlement({
      agentId: dto.agentId,
      settlementNumber,
      totalAmount,
      paymentMethod: dto.paymentMethod,
      notes: dto.notes,
      commissionIds: commissions.map((c) => c.id),
    });

    await this.agentRepo.logActivity(
      dto.agentId,
      'SETTLEMENT_CREATED',
      `Commission statement ${settlementNumber} generated. Total: USD ${totalAmount.toFixed(2)}`
    );

    return settlement;
  }

  // Admin pays settlement statement
  async paySettlement(user: UserSessionPayload, settlementId: string) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only platform administrators can settle payouts');
    }

    const updated = await this.agentRepo.updateSettlementStatus(settlementId, 'PAID');

    await this.agentRepo.logActivity(
      updated.agentId,
      'SETTLEMENT_PAID',
      `Settlement ${updated.settlementNumber} marked as PAID & SETTLED by admin ${user.email}`
    );

    return updated;
  }

  async listAgents(user: UserSessionPayload) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can view agents profiles');
    }
    return this.agentRepo.findAllAgents();
  }

  async updateAgentStatus(user: UserSessionPayload, agentId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can update agent statuses');
    }
    return this.agentRepo.updateAgentStatus(agentId, status);
  }

  async deleteAgent(user: UserSessionPayload, agentId: string) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can delete agents');
    }
    return this.agentRepo.deleteAgent(agentId);
  }

  async updateAgentDetails(
    user: UserSessionPayload,
    agentId: string,
    dto: {
      companyName?: string;
      companyRegNumber?: string;
      creditLimit?: number;
      commissionRate?: number;
    }
  ) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can edit agent details');
    }

    return this.prisma.client.b2BProfile.update({
      where: { id: agentId },
      data: {
        companyName: dto.companyName,
        companyRegNumber: dto.companyRegNumber,
        creditLimit: dto.creditLimit !== undefined ? new Prisma.Decimal(dto.creditLimit) : undefined,
        commissionRate: dto.commissionRate !== undefined ? new Prisma.Decimal(dto.commissionRate) : undefined,
      },
    });
  }

  async createAgent(
    user: UserSessionPayload,
    dto: {
      email: string;
      password?: string;
      companyName: string;
      companyRegNumber?: string;
      creditLimit?: number;
    }
  ) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can create agents');
    }

    const existing = await this.prisma.client.user.findFirst({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const password = dto.password || 'AgentDefault@2026';
    const passwordHash = await hashValue(password);

    return this.prisma.client.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          isActive: true,
        },
      });

      const b2bRole = await tx.role.findFirst({
        where: { code: RoleType.B2B_PARTNER },
      });
      if (b2bRole) {
        await tx.userRole.create({
          data: {
            userId: newUser.id,
            roleId: b2bRole.id,
          },
        });
      }

      const profile = await tx.b2BProfile.create({
        data: {
          userId: newUser.id,
          companyName: dto.companyName,
          companyRegNumber: dto.companyRegNumber || null,
          creditLimit: new Prisma.Decimal(dto.creditLimit || 0.00),
          creditBalance: new Prisma.Decimal(0.00),
          status: 'ACTIVE',
        },
      });

      return {
        id: profile.id,
        email: newUser.email,
        companyName: profile.companyName,
        companyRegNumber: profile.companyRegNumber,
        creditLimit: profile.creditLimit,
        status: profile.status,
        tempPassword: dto.password ? undefined : password,
      };
    });
  }
}
