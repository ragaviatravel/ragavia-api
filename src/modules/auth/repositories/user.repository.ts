import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { User, RoleType, Prisma } from '../../../common/database';

@Injectable()
export class UserRepository {
  constructor(private prisma: PrismaService) {}

  async findByEmail(email: string): Promise<(User & { roles: { role: { code: RoleType } }[] }) | null> {
    return this.prisma.client.user.findFirst({
      where: { email, deletedAt: null },
      include: {
        roles: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  async findById(id: string): Promise<(User & { 
    roles: { role: { code: RoleType; permissions: { permission: { code: string } }[] } }[];
    customerProfile: any;
    merchantProfile: any;
    b2bProfile: any;
  }) | null> {
    return this.prisma.client.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
        customerProfile: true,
        merchantProfile: true,
        b2bProfile: true,
      },
    }) as any;
  }

  async createUserWithProfile(
    email: string,
    passwordHash: string,
    roleType: RoleType,
    profileData?: {
      phoneNumber?: string;
      businessName?: string;
      merchantType?: string;
      companyName?: string;
    }
  ): Promise<User> {
    return this.prisma.client.$transaction(async (tx) => {
      // Find the corresponding role
      const role = await tx.role.findUnique({
        where: { code: roleType },
      });

      if (!role) {
        throw new Error(`Role with code ${roleType} not found. DB seed may be missing.`);
      }

      // Create the user
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          isActive: true,
        },
      });

      // Link User & Role
      await tx.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      });

      // Create specific profile based on role
      if (roleType === RoleType.CUSTOMER) {
        const membershipNumber = 'RAG-' + Math.floor(100000 + Math.random() * 900000);
        await tx.customerProfile.create({
          data: {
            userId: user.id,
            phoneNumber: profileData?.phoneNumber,
            membershipNumber,
            membershipTier: 'BRONZE',
          },
        });
      } else if (roleType === RoleType.MERCHANT_OWNER || roleType === RoleType.MERCHANT_STAFF) {
        await tx.merchantProfile.create({
          data: {
            userId: user.id,
            businessName: profileData?.businessName || 'Unknown Merchant',
            merchantType: profileData?.merchantType || 'GENERAL',
            status: 'PENDING',
          },
        });
      } else if (roleType === RoleType.B2B_PARTNER) {
        await tx.b2BProfile.create({
          data: {
            userId: user.id,
            companyName: profileData?.companyName || 'Unknown B2B Partner',
            creditLimit: new Prisma.Decimal(0.00),
            creditBalance: new Prisma.Decimal(0.00),
            status: 'ACTIVE',
          },
        });
      }

      return user;
    });
  }

  async softDelete(id: string): Promise<User> {
    return this.prisma.client.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
