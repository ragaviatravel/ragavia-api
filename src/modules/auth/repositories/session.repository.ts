import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Session } from '../../../common/database';

@Injectable()
export class SessionRepository {
  constructor(private prisma: PrismaService) {}

  async createSession(
    userId: string,
    refreshToken: string,
    expiresAt: Date,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Session> {
    return this.prisma.client.session.create({
      data: {
        userId,
        refreshToken,
        expiresAt,
        ipAddress,
        userAgent,
      },
    });
  }

  async findSession(refreshToken: string): Promise<Session | null> {
    return this.prisma.client.session.findUnique({
      where: { refreshToken },
    });
  }

  async revokeSession(refreshToken: string): Promise<Session> {
    return this.prisma.client.session.update({
      where: { refreshToken },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<any> {
    return this.prisma.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
