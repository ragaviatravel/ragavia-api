import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  PaymentTransaction,
  PaymentLog,
  PaymentWebhook,
  PaymentStatus,
  Prisma,
} from '../../../common/database';

@Injectable()
export class PaymentRepository {
  constructor(private prisma: PrismaService) {}

  async createTransaction(data: {
    bookingId: string;
    transactionRef: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    status: PaymentStatus;
  }): Promise<PaymentTransaction> {
    return this.prisma.client.paymentTransaction.create({
      data: {
        bookingId: data.bookingId,
        transactionRef: data.transactionRef,
        amount: new Prisma.Decimal(data.amount),
        currency: data.currency,
        paymentMethod: data.paymentMethod,
        status: data.status,
      },
    });
  }

  async findById(id: string): Promise<PaymentTransaction | null> {
    return this.prisma.client.paymentTransaction.findFirst({
      where: { id },
      include: {
        booking: {
          include: {
            customer: {
              select: {
                id: true,
                email: true,
              },
            },
            package: true,
            price: true,
          },
        },
        logs: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async findByTransactionRef(transactionRef: string): Promise<PaymentTransaction | null> {
    return this.prisma.client.paymentTransaction.findFirst({
      where: { transactionRef },
      include: {
        booking: {
          include: {
            customer: {
              select: {
                id: true,
                email: true,
              },
            },
            package: true,
            price: true,
          },
        },
      },
    });
  }

  async findByBookingId(bookingId: string): Promise<PaymentTransaction[]> {
    return this.prisma.client.paymentTransaction.findMany({
      where: { bookingId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateTransactionStatus(
    id: string,
    status: PaymentStatus,
    gatewayRef?: string,
    gatewayResponse?: any
  ): Promise<PaymentTransaction> {
    return this.prisma.client.paymentTransaction.update({
      where: { id },
      data: {
        status,
        ...(gatewayRef && { gatewayRef }),
        ...(gatewayResponse && { gatewayResponse }),
      },
    });
  }

  async cancelOtherPendingTransactions(bookingId: string, activeTxRef: string): Promise<number> {
    const result = await this.prisma.client.paymentTransaction.updateMany({
      where: {
        bookingId,
        status: PaymentStatus.PENDING,
        transactionRef: { not: activeTxRef },
      },
      data: {
        status: PaymentStatus.CANCELLED,
      },
    });
    return result.count;
  }

  async createLog(data: {
    transactionId?: string;
    bookingId?: string;
    action: string;
    level: 'INFO' | 'WARN' | 'ERROR';
    message: string;
    details?: string;
  }): Promise<PaymentLog> {
    return this.prisma.client.paymentLog.create({
      data: {
        transactionId: data.transactionId,
        bookingId: data.bookingId,
        action: data.action,
        level: data.level,
        message: data.message,
        details: data.details,
      },
    });
  }

  async createWebhookLog(data: {
    payload: any;
    headers: any;
    status: 'PENDING' | 'PROCESSED' | 'FAILED';
    errorMessage?: string;
    processedAt?: Date;
  }): Promise<PaymentWebhook> {
    return this.prisma.client.paymentWebhook.create({
      data: {
        payload: data.payload,
        headers: data.headers,
        status: data.status,
        errorMessage: data.errorMessage,
        processedAt: data.processedAt,
      },
    });
  }

  async updateWebhookLogStatus(
    id: string,
    status: 'PROCESSED' | 'FAILED',
    errorMessage?: string
  ): Promise<PaymentWebhook> {
    return this.prisma.client.paymentWebhook.update({
      where: { id },
      data: {
        status,
        errorMessage,
        processedAt: new Date(),
      },
    });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: PaymentStatus;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.PaymentTransactionWhereInput = {
      ...(params.status && { status: params.status }),
      ...(params.search && {
        OR: [
          { transactionRef: { contains: params.search, mode: 'insensitive' } },
          { gatewayRef: { contains: params.search, mode: 'insensitive' } },
          {
            booking: {
              bookingNumber: { contains: params.search, mode: 'insensitive' },
            },
          },
          {
            booking: {
              customer: {
                email: { contains: params.search, mode: 'insensitive' },
              },
            },
          },
        ],
      }),
    };

    const orderBy: Prisma.PaymentTransactionOrderByWithRelationInput = params.sortBy
      ? { [params.sortBy]: params.sortOrder || 'desc' }
      : { createdAt: 'desc' };

    const [data, total] = await Promise.all([
      this.prisma.client.paymentTransaction.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy,
        include: {
          booking: {
            select: {
              bookingNumber: true,
              customer: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.client.paymentTransaction.count({ where }),
    ]);

    return { data, total };
  }

  async findByCustomer(params: {
    customerId: string;
    skip?: number;
    take?: number;
  }) {
    const where: Prisma.PaymentTransactionWhereInput = {
      booking: {
        customerId: params.customerId,
      },
    };

    const [data, total] = await Promise.all([
      this.prisma.client.paymentTransaction.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 10,
        orderBy: { createdAt: 'desc' },
        include: {
          booking: {
            select: {
              bookingNumber: true,
              package: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.client.paymentTransaction.count({ where }),
    ]);

    return { data, total };
  }

  async findLogs(params: {
    skip?: number;
    take?: number;
    bookingId?: string;
    transactionId?: string;
  }) {
    const where: Prisma.PaymentLogWhereInput = {
      ...(params.bookingId && { bookingId: params.bookingId }),
      ...(params.transactionId && { transactionId: params.transactionId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.paymentLog.findMany({
        where,
        skip: params.skip || 0,
        take: params.take || 20,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.paymentLog.count({ where }),
    ]);

    return { data, total };
  }

  async findWebhookLogs(params: { skip?: number; take?: number }) {
    const [data, total] = await Promise.all([
      this.prisma.client.paymentWebhook.findMany({
        skip: params.skip || 0,
        take: params.take || 20,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.paymentWebhook.count(),
    ]);
    return { data, total };
  }
}
