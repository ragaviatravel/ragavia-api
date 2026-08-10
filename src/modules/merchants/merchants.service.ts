import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { MerchantRepository } from './repositories/merchant.repository';
import { MembershipsService } from '../memberships/memberships.service';
import { MembershipRepository } from '../memberships/repositories/membership.repository';
import { RedeemMembershipDto } from './dto/redeem-membership.dto';
import { UserSessionPayload } from '../../common/types';
import { MembershipStatus, RoleType } from '../../common/database';
import { PrismaService } from '../database/prisma.service';
import { hashValue } from '../../common/auth';

@Injectable()
export class MerchantsService {
  private readonly defaultCommissionRate: number;

  constructor(
    private merchantRepo: MerchantRepository,
    private membershipsService: MembershipsService,
    private membershipRepo: MembershipRepository,
    private prisma: PrismaService
  ) {
    this.defaultCommissionRate = Number(process.env.MERCHANT_COMMISSION_RATE || '10.00'); // defaults to 10%
  }

  private async getMerchantContext(userId: string) {
    const merchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!merchant) {
      throw new ForbiddenException('User is not authorized as a merchant operator');
    }
    // If this is a staff profile, resolve the parent (owner) merchant profile
    if (merchant.parentId) {
      const parentMerchant = await this.merchantRepo.findProfileById(merchant.parentId);
      if (!parentMerchant) {
        throw new ForbiddenException('Parent merchant business not found or suspended');
      }
      return parentMerchant;
    }
    return merchant;
  }

  async getDashboard(userId: string) {
    const merchant = await this.getMerchantContext(userId);
    return this.merchantRepo.getDashboardMetrics(merchant.id);
  }

  async validateQR(userId: string, qrPayload: string) {
    const merchant = await this.getMerchantContext(userId);

    let membership: any;
    if (qrPayload.startsWith('RAG-MEM:')) {
      // Reuses core signature checks and scan log audits
      const validation = await this.membershipsService.validateQRCode(qrPayload, userId);
      membership = validation.membership;
    } else {
      // Manual entry: lookup by membership number directly
      membership = await this.membershipRepo.findByMembershipNumber(qrPayload);
      if (!membership) {
        throw new NotFoundException(`No active membership matches pass number ${qrPayload}`);
      }
      
      // Audit manual scan lookup
      await this.membershipRepo.createScanLog({
        membershipId: membership.id,
        scannedById: userId,
        status: membership.status === 'ACTIVE' ? 'SUCCESS' : 'FAILED',
        notes: `Manual lookup performed. Pass status: ${membership.status}`,
      });
    }

    // Check duplicate redemptions today
    const alreadyRedeemedToday = await this.merchantRepo.checkDuplicateRedemptionToday(
      membership.id,
      merchant.id
    );

    const customerProfile = (membership as any).customer?.customerProfile;
    const tier = customerProfile?.membershipTier || 'BRONZE';
    const customerName = customerProfile?.firstName
      ? `${customerProfile.firstName} ${customerProfile.lastName || ''}`.trim()
      : (membership as any).customer?.email || 'customer@ragavia.com';

    return {
      valid: true,
      alreadyRedeemedToday,
      membership: {
        id: membership.id,
        membershipNumber: membership.membershipNumber,
        status: membership.status,
        expiryDate: membership.expiryDate,
        customerName,
        tier,
        packageName: membership.package.name,
        bookingNumber: membership.booking.bookingNumber,
      },
    };
  }

  async redeem(userId: string, dto: RedeemMembershipDto) {
    const merchant = await this.getMerchantContext(userId);

    // 1. Fetch and validate membership eligibility
    const membership = (await this.membershipRepo.findById(dto.membershipId)) as any;
    if (!membership) {
      throw new NotFoundException(`Membership pass with ID ${dto.membershipId} not found`);
    }

    if (membership.status !== MembershipStatus.ACTIVE) {
      throw new BadRequestException(`Membership pass is not active (Current status: ${membership.status})`);
    }

    const expiryDate = new Date(membership.expiryDate);
    if (expiryDate < new Date()) {
      throw new BadRequestException('Membership pass has expired');
    }

    // 2. Prevent duplicate redemption today
    const alreadyRedeemed = await this.merchantRepo.checkDuplicateRedemptionToday(
      dto.membershipId,
      merchant.id
    );
    if (alreadyRedeemed) {
      throw new ConflictException('This membership pass has already been redeemed at your shop today');
    }

    // 3. Apply Discount calculations
    const customerProfile = (membership as any).customer?.customerProfile;
    const tier = customerProfile?.membershipTier || 'BRONZE';
    const eligibleRate = tier.toUpperCase() === 'PLATINUM' ? 25 :
                        tier.toUpperCase() === 'GOLD' ? 20 :
                        tier.toUpperCase() === 'SILVER' ? 15 : 10;

    if (dto.discountType === 'PERCENTAGE' && dto.discountValue > eligibleRate) {
      throw new BadRequestException(`Discount percentage exceeds the member's eligible tier limit of ${eligibleRate}%`);
    }

    let discountAmount = 0;
    if (dto.discountType === 'PERCENTAGE') {
      discountAmount = (dto.billAmount * dto.discountValue) / 100;
    } else {
      discountAmount = dto.discountValue;
    }

    // Clamp discount value to not exceed gross bill
    if (discountAmount > dto.billAmount) {
      discountAmount = dto.billAmount;
    }

    const finalAmount = dto.billAmount - discountAmount;

    // 4. Calculate commission based on modular calculator rule (10% standard rate on final amount)
    const commissionRate = this.defaultCommissionRate;
    const commissionAmount = (finalAmount * commissionRate) / 100;

    // 5. Commit transactions inside repository
    const redemption = await this.merchantRepo.createRedemption({
      membershipId: dto.membershipId,
      merchantId: merchant.id,
      redeemedById: userId,
      billAmount: dto.billAmount,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      discountAmount,
      finalAmount,
      notes: dto.notes || '',
      commissionRate,
      commissionAmount,
    });

    // 6. Write status transition log
    await this.membershipRepo.updateStatus(
      dto.membershipId,
      MembershipStatus.ACTIVE,
      'BENEFIT_REDEEMED',
      `Benefit redeemed at shop ${merchant.businessName}. Discount applied: USD ${discountAmount.toFixed(2)}. Final bill: USD ${finalAmount.toFixed(2)}.`,
      userId
    );

    return {
      redemptionId: redemption.id,
      billAmount: dto.billAmount,
      discountAmount,
      finalAmount,
      commissionAmount,
      membershipNumber: membership.membershipNumber,
    };
  }

  async getRedemptionHistory(
    user: UserSessionPayload,
    query: { page?: number; limit?: number; admin?: boolean; search?: string }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    const viewAsAdmin = isAdmin && query.admin === true;

    let result;
    if (viewAsAdmin) {
      result = await this.merchantRepo.findRedemptions({
        skip,
        take: limit,
        search: query.search,
      });
    } else {
      const merchant = await this.getMerchantContext(user.userId);
      result = await this.merchantRepo.findRedemptions({
        merchantId: merchant.id,
        skip,
        take: limit,
        search: query.search,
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

  async getCommissionHistory(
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
      result = await this.merchantRepo.findCommissions({
        skip,
        take: limit,
      });
    } else {
      const merchant = await this.getMerchantContext(user.userId);
      result = await this.merchantRepo.findCommissions({
        merchantId: merchant.id,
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

  async listMerchants(user: UserSessionPayload) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin) {
      throw new ForbiddenException('Only administrators can view merchants profiles');
    }
    return this.merchantRepo.findAllMerchants();
  }

  async listStaff(userId: string) {
    const ownerMerchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!ownerMerchant || ownerMerchant.parentId) {
      throw new ForbiddenException('Only merchant owners can manage staff profiles');
    }

    return this.prisma.client.merchantProfile.findMany({
      where: { parentId: ownerMerchant.id, deletedAt: null },
      include: {
        user: {
          select: {
            email: true,
            isActive: true,
          },
        },
      },
    });
  }

  async addStaff(
    userId: string,
    dto: {
      email: string;
      name: string;
      password?: string;
    }
  ) {
    const ownerMerchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!ownerMerchant || ownerMerchant.parentId) {
      throw new ForbiddenException('Only merchant owners can manage staff profiles');
    }

    const existing = await this.prisma.client.user.findFirst({
      where: { email: dto.email },
    });
    if (existing) {
      if (existing.deletedAt !== null) {
        // Purge the soft-deleted user and their associated relations to allow recreation
        await this.prisma.client.$transaction(async (tx: any) => {
          await tx.merchantRedemption.deleteMany({
            where: { redeemedById: existing.id },
          });
          await tx.user.delete({
            where: { id: existing.id },
          });
        });
      } else {
        throw new ConflictException('Email already registered');
      }
    }

    const password = dto.password || 'StaffDefault@2026';
    const passwordHash = await hashValue(password);

    return this.prisma.client.$transaction(async (tx: any) => {
      const newUser = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          isActive: true,
        },
      });

      const staffRole = await tx.role.findFirst({
        where: { code: RoleType.MERCHANT_STAFF },
      });
      if (staffRole) {
        await tx.userRole.create({
          data: {
            userId: newUser.id,
            roleId: staffRole.id,
          },
        });
      }

      const profile = await tx.merchantProfile.create({
        data: {
          userId: newUser.id,
          businessName: dto.name,
          merchantType: 'STAFF',
          parentId: ownerMerchant.id,
          status: 'APPROVED',
        },
      });

      return {
        id: profile.id,
        email: newUser.email,
        name: profile.businessName,
        tempPassword: dto.password ? undefined : password,
      };
    });
  }

  async editStaff(
    userId: string,
    staffProfileId: string,
    dto: {
      name: string;
      isActive?: boolean;
    }
  ) {
    const ownerMerchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!ownerMerchant || ownerMerchant.parentId) {
      throw new ForbiddenException('Only merchant owners can manage staff profiles');
    }

    const staffProfile = await this.prisma.client.merchantProfile.findFirst({
      where: { id: staffProfileId, parentId: ownerMerchant.id, deletedAt: null },
    });
    if (!staffProfile) {
      throw new NotFoundException('Merchant staff profile not found');
    }

    return this.prisma.client.$transaction(async (tx: any) => {
      const updatedProfile = await tx.merchantProfile.update({
        where: { id: staffProfileId },
        data: {
          businessName: dto.name,
        },
      });

      if (dto.isActive !== undefined) {
        await tx.user.update({
          where: { id: staffProfile.userId },
          data: {
            isActive: dto.isActive,
          },
        });
      }

      return updatedProfile;
    });
  }

  async deleteStaff(userId: string, staffProfileId: string) {
    const ownerMerchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!ownerMerchant || ownerMerchant.parentId) {
      throw new ForbiddenException('Only merchant owners can manage staff profiles');
    }

    const staffProfile = await this.prisma.client.merchantProfile.findFirst({
      where: { id: staffProfileId, parentId: ownerMerchant.id, deletedAt: null },
    });
    if (!staffProfile) {
      throw new NotFoundException('Merchant staff profile not found');
    }

    return this.prisma.client.$transaction(async (tx: any) => {
      // Delete any MerchantRedemption records where redeemedById = staffProfile.userId
      await tx.merchantRedemption.deleteMany({
        where: { redeemedById: staffProfile.userId },
      });

      // Hard delete user (which cascades to MerchantProfile, UserRole, Session)
      await tx.user.delete({
        where: { id: staffProfile.userId },
      });

      return { success: true };
    });
  }

  async getProfile(userId: string) {
    const merchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!merchant) {
      throw new NotFoundException('Merchant profile not found');
    }

    if (merchant.parentId) {
      const parentMerchant = await this.merchantRepo.findProfileById(merchant.parentId);
      if (!parentMerchant) {
        throw new NotFoundException('Parent merchant profile not found');
      }
      return parentMerchant;
    }

    return merchant;
  }

  async updateProfile(userId: string, dto: { businessName: string }) {
    const merchant = await this.merchantRepo.findProfileByUserId(userId);
    if (!merchant) {
      throw new NotFoundException('Merchant profile not found');
    }

    if (merchant.parentId) {
      throw new ForbiddenException('Only merchant owners can update the profile');
    }

    return this.prisma.client.merchantProfile.update({
      where: { id: merchant.id },
      data: {
        businessName: dto.businessName,
      },
    });
  }
}
