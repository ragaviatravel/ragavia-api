import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { UserRepository } from './repositories/user.repository';
import { SessionRepository } from './repositories/session.repository';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { hashValue, compareValue, signToken } from '../../common/auth';
import { AccessTokenResponse, UserSessionPayload } from '../../common/types';
import { RoleRepository } from '../rbac/repositories/role.repository';

@Injectable()
export class AuthService {
  constructor(
    private userRepo: UserRepository,
    private sessionRepo: SessionRepository,
    private roleRepo: RoleRepository
  ) {}

  async register(dto: RegisterDto): Promise<void> {
    const existing = await this.userRepo.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await hashValue(dto.password);
    await this.userRepo.createUserWithProfile(dto.email, passwordHash, dto.role, {
      phoneNumber: dto.phoneNumber,
      businessName: dto.businessName,
      merchantType: dto.merchantType,
      companyName: dto.companyName,
    });
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string): Promise<AccessTokenResponse> {
    const user = await this.userRepo.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await compareValue(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User account is deactivated');
    }

    // Resolve all roles and permissions
    const roles: string[] = [];
    const permissions = new Set<string>();

    for (const userRole of user.roles) {
      roles.push(userRole.role.code);
      const roleWithPerms = await this.roleRepo.findRoleByCode(userRole.role.code);
      if (roleWithPerms) {
        for (const rp of roleWithPerms.permissions) {
          permissions.add(rp.permission.code);
        }
      }
    }

    const payload: UserSessionPayload = {
      userId: user.id,
      email: user.email,
      roles,
      permissions: Array.from(permissions),
    };

    // Sign Access & Refresh Tokens
    const jwtSecret = process.env.JWT_SECRET || 'ragavia-secret';
    const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET || 'ragavia-refresh-secret';

    const accessToken = signToken(payload, jwtSecret, '30d');
    const refreshToken = signToken({ userId: user.id }, jwtRefreshSecret, '30d');

    // Persist refresh session
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.sessionRepo.createSession(user.id, refreshToken, expiresAt, ipAddress, userAgent);

    return {
      accessToken,
      refreshToken,
      expiresIn: 30 * 24 * 60 * 60, // 30 days in seconds
    };
  }

  async refresh(dto: RefreshDto): Promise<Omit<AccessTokenResponse, 'refreshToken'>> {
    const session = await this.sessionRepo.findSession(dto.refreshToken);
    if (!session || session.revokedAt || new Date() > session.expiresAt) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userRepo.findById(session.userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or suspended');
    }

    // Resolve roles & permissions
    const roles: string[] = [];
    const permissions = new Set<string>();

    for (const userRole of user.roles) {
      roles.push(userRole.role.code);
      const roleWithPerms = await this.roleRepo.findRoleByCode(userRole.role.code);
      if (roleWithPerms) {
        for (const rp of roleWithPerms.permissions) {
          permissions.add(rp.permission.code);
        }
      }
    }

    const payload: UserSessionPayload = {
      userId: user.id,
      email: user.email,
      roles,
      permissions: Array.from(permissions),
    };

    const jwtSecret = process.env.JWT_SECRET || 'ragavia-secret';
    const accessToken = signToken(payload, jwtSecret, '30d');

    return {
      accessToken,
      expiresIn: 30 * 24 * 60 * 60,
    };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.sessionRepo.revokeSession(refreshToken);
  }
}
