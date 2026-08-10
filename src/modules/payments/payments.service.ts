import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PaymentRepository } from './repositories/payment.repository';
import { BookingRepository } from '../booking/repositories/booking.repository';
import { BaliBankGatewayService } from './services/balibank-gateway.service';
import { EmailService } from './services/email.service';
import { MembershipsService } from '../memberships/memberships.service';
import { AgentsService } from '../agents/agents.service';
import { PaymentStatus, BookingState, PaymentTransaction } from '../../common/database';
import { UserSessionPayload } from '../../common/types';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PaymentsService {
  constructor(
    private paymentRepo: PaymentRepository,
    private bookingRepo: BookingRepository,
    private gatewayService: BaliBankGatewayService,
    private emailService: EmailService,
    private membershipsService: MembershipsService,
    private agentsService: AgentsService,
    private prisma: PrismaService
  ) {}

  async createPayment(
    userId: string,
    bookingId: string,
    paymentMethod = 'CARD',
    isAdmin = false
  ): Promise<any> {
    // 1. Fetch booking details
    const booking = (await this.bookingRepo.findById(bookingId)) as any;
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found`);
    }

    // 2. Validate booking ownership
    if (!isAdmin && booking.customerId !== userId) {
      const agent = await this.prisma.client.b2BProfile.findFirst({
        where: { userId, deletedAt: null }
      });
      if (!agent || booking.agentId !== agent.id) {
        throw new ForbiddenException('You do not have access to pay for this booking');
      }
    }

    // 3. Validate booking status is PENDING_PAYMENT
    if (booking.status === BookingState.CANCELLED) {
      throw new BadRequestException('Cannot pay for a cancelled booking');
    }
    if (booking.status === BookingState.CONFIRMED || booking.status === BookingState.COMPLETED) {
      throw new BadRequestException(`Booking is already in ${booking.status} state`);
    }
    if (booking.status !== BookingState.PENDING_PAYMENT) {
      throw new BadRequestException(`Booking is not pending payment (Current state: ${booking.status})`);
    }

    // 4. Validate booking is not already paid
    if (booking.paymentStatus === PaymentStatus.PAID) {
      throw new ConflictException('This booking has already been paid');
    }

    // 5. Generate secure unique Transaction Reference (TXN-YYMMDD-XXXX)
    const now = new Date();
    const year = String(now.getFullYear()).slice(-2);
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const transactionRef = `TXN-${year}${month}${day}-${rand}`;

    const grandTotal = Number(booking.price?.grandTotal || 0);
    if (grandTotal <= 0) {
      throw new BadRequestException('Booking amount must be greater than zero to initiate payment');
    }

    // 6. Cancel other active pending transactions for this booking to prevent double charge issues
    await this.paymentRepo.cancelOtherPendingTransactions(bookingId, transactionRef);

    // 7. Create Payment Transaction in PENDING status
    const transaction = await this.paymentRepo.createTransaction({
      bookingId,
      transactionRef,
      amount: grandTotal,
      currency: booking.price?.adultCost ? 'USD' : 'USD', // defaults to USD
      paymentMethod,
      status: PaymentStatus.PENDING,
    });

    // 8. Log initiation attempt
    await this.paymentRepo.createLog({
      transactionId: transaction.id,
      bookingId,
      action: 'PAYMENT_INITIATED',
      level: 'INFO',
      message: `Payment initiated for booking ${booking.bookingNumber} using ${paymentMethod}. Amount: USD ${grandTotal}`,
    });

    // 9. Generate secure Bali Bank Checkout session redirect URL
    const checkoutResult = await this.gatewayService.createCheckoutSession({
      transactionRef,
      amount: grandTotal,
      currency: 'USD',
      paymentMethod,
      bookingNumber: booking.bookingNumber,
      customerEmail: (booking.customer as any).email || 'customer@ragavia.com',
      successUrl: `/dashboard/payments/success?ref=${transactionRef}`,
      failureUrl: `/dashboard/payments/failed?ref=${transactionRef}`,
      cancelUrl: `/dashboard/payments/failed?ref=${transactionRef}&cancelled=true`,
    });

    // Update gateway reference
    await this.paymentRepo.updateTransactionStatus(
      transaction.id,
      PaymentStatus.PENDING,
      checkoutResult.gatewaySessionId
    );

    return {
      transactionId: transaction.id,
      transactionRef,
      amount: grandTotal,
      currency: 'USD',
      paymentMethod,
      status: PaymentStatus.PENDING,
      checkoutUrl: checkoutResult.checkoutUrl,
    };
  }

  async retryPayment(
    userId: string,
    bookingId: string,
    isAdmin = false
  ): Promise<any> {
    // Retry logs the previous transactions as cancelled / failed and triggers a new session
    const transactions = await this.paymentRepo.findByBookingId(bookingId);
    
    // We log the retry action
    await this.paymentRepo.createLog({
      bookingId,
      action: 'PAYMENT_RETRY_TRIGGERED',
      level: 'INFO',
      message: `Retry payment triggered for booking ID ${bookingId}`,
    });

    return this.createPayment(userId, bookingId, 'CARD', isAdmin);
  }

  async handleWebhook(headers: Record<string, any>, rawBody: string, body: any): Promise<any> {
    const signature = headers['x-balibank-signature'] || headers['X-BaliBank-Signature'];
    
    // 1. Create a webhook entry in database
    const webhookLog = await this.paymentRepo.createWebhookLog({
      payload: body,
      headers,
      status: 'PENDING',
    });

    // 2. Validate signature
    if (!signature) {
      const errMsg = 'Webhook signature header missing';
      await this.paymentRepo.updateWebhookLogStatus(webhookLog.id, 'FAILED', errMsg);
      await this.paymentRepo.createLog({
        action: 'WEBHOOK_SIGNATURE_FAILED',
        level: 'ERROR',
        message: 'Bali Bank Webhook signature check failed: header missing',
      });
      throw new BadRequestException(errMsg);
    }

    const isValid = this.gatewayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      const errMsg = 'Webhook signature verification failed';
      await this.paymentRepo.updateWebhookLogStatus(webhookLog.id, 'FAILED', errMsg);
      await this.paymentRepo.createLog({
        action: 'WEBHOOK_SIGNATURE_FAILED',
        level: 'ERROR',
        message: 'Bali Bank Webhook signature mismatch',
      });
      throw new ForbiddenException(errMsg);
    }

    // 3. Signature is valid, process payload
    const payload = this.gatewayService.parseWebhookPayload(body);
    
    // Find matching transaction
    const transaction = (await this.paymentRepo.findByTransactionRef(payload.transactionRef)) as any;
    if (!transaction) {
      const errMsg = `Payment transaction not found for ref ${payload.transactionRef}`;
      await this.paymentRepo.updateWebhookLogStatus(webhookLog.id, 'FAILED', errMsg);
      throw new NotFoundException(errMsg);
    }

    // Check idempotency (already paid)
    if (transaction.status === PaymentStatus.PAID) {
      await this.paymentRepo.updateWebhookLogStatus(webhookLog.id, 'PROCESSED');
      return { success: true, message: 'Transaction already marked as paid' };
    }

    // 4. Update transaction status and booking status
    const statusMap: Record<string, PaymentStatus> = {
      PAID: PaymentStatus.PAID,
      FAILED: PaymentStatus.FAILED,
      CANCELLED: PaymentStatus.CANCELLED,
    };
    const paymentStatus = statusMap[payload.status] || PaymentStatus.FAILED;

    await this.paymentRepo.updateTransactionStatus(
      transaction.id,
      paymentStatus,
      payload.gatewayRef,
      body
    );

    // Write Log
    await this.paymentRepo.createLog({
      transactionId: transaction.id,
      bookingId: transaction.bookingId,
      action: 'PAYMENT_WEBHOOK_PROCESSED',
      level: paymentStatus === PaymentStatus.PAID ? 'INFO' : 'WARN',
      message: `Webhook processed. Status updated to ${paymentStatus}. Gateway Ref: ${payload.gatewayRef}`,
    });

    // Update Booking status based on payment outcome
    let finalBookingState = transaction.booking.status;
    let finalBookingPaymentState = transaction.booking.paymentStatus;
    let historyNotes = '';

    if (paymentStatus === PaymentStatus.PAID) {
      finalBookingState = BookingState.CONFIRMED;
      finalBookingPaymentState = PaymentStatus.PAID;
      historyNotes = `Payment successful via Bali Bank. Transaction Reference: ${payload.transactionRef}`;
    } else if (paymentStatus === PaymentStatus.FAILED) {
      finalBookingPaymentState = PaymentStatus.FAILED;
      historyNotes = `Payment attempt failed. Transaction Reference: ${payload.transactionRef}`;
    } else if (paymentStatus === PaymentStatus.CANCELLED) {
      finalBookingPaymentState = PaymentStatus.CANCELLED;
      historyNotes = `Payment attempt cancelled by customer. Transaction Reference: ${payload.transactionRef}`;
    }

    // Reuse existing booking repository status update
    const updatedBooking = (await this.bookingRepo.updateStatus(transaction.bookingId, {
      status: finalBookingState,
      paymentStatus: finalBookingPaymentState,
      notes: historyNotes,
      performedById: (transaction.booking as any)?.customer?.id || null,
    })) as any;

    // 5. Send Email Notifications and Generate Pass upon successful payment
    if (paymentStatus === PaymentStatus.PAID) {
      try {
        // Automatically generate pass
        await this.membershipsService.createMembership(updatedBooking.id);

        // Auto-calculate agent commission if booking was made by agent
        if (updatedBooking.agentId) {
          try {
            await this.agentsService.calculateCommission(updatedBooking.id);
          } catch (commErr) {
            console.error('Failed to calculate agent commission:', commErr);
          }
        }

        const customerEmail = (transaction.booking as any)?.customer?.email || 'customer@ragavia.com';
        
        // Confirmation email
        await this.emailService.sendBookingConfirmationEmail(customerEmail, {
          bookingNumber: updatedBooking.bookingNumber,
          packageName: updatedBooking.package.name,
          travelDate: updatedBooking.travelDate.toLocaleDateString(),
          totalPrice: Number(updatedBooking.price?.grandTotal || 0),
          currency: updatedBooking.price?.adultCost ? 'USD' : 'USD',
          adultCount: updatedBooking.adultCount,
          childCount: updatedBooking.childCount,
          infantCount: updatedBooking.infantCount,
        });

        // Receipt email
        await this.emailService.sendPaymentReceiptEmail(customerEmail, {
          transactionRef: payload.transactionRef,
          gatewayRef: payload.gatewayRef,
          amount: payload.amount,
          currency: payload.currency,
          paymentMethod: payload.paymentMethod,
          bookingNumber: updatedBooking.bookingNumber,
        });

        await this.paymentRepo.createLog({
          transactionId: transaction.id,
          bookingId: transaction.bookingId,
          action: 'NOTIFICATIONS_DISPATCHED',
          level: 'INFO',
          message: `Booking confirmation and payment receipt emails sent successfully to ${customerEmail}`,
        });
      } catch (err: any) {
        // Log notification failures but do not revert payment status
        await this.paymentRepo.createLog({
          transactionId: transaction.id,
          bookingId: transaction.bookingId,
          action: 'NOTIFICATIONS_FAILED',
          level: 'ERROR',
          message: `Failed to dispatch emails: ${err.message}`,
        });
      }
    }

    await this.paymentRepo.updateWebhookLogStatus(webhookLog.id, 'PROCESSED');
    return { success: true, message: 'Webhook processed and state synchronized' };
  }

  async getTransactionDetails(id: string, user: UserSessionPayload): Promise<any> {
    const transaction = (await this.paymentRepo.findById(id)) as any;
    if (!transaction) {
      throw new NotFoundException(`Payment transaction with ID ${id} not found`);
    }

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin && transaction.booking.customerId !== user.userId) {
      const agent = await this.prisma.client.b2BProfile.findFirst({
        where: { userId: user.userId, deletedAt: null }
      });
      if (!agent || transaction.booking.agentId !== agent.id) {
        throw new ForbiddenException('You do not have access to view this payment transaction');
      }
    }

    return transaction;
  }

  async getPaymentHistory(
    user: UserSessionPayload,
    query: { page?: number; limit?: number; admin?: boolean; status?: PaymentStatus; search?: string }
  ): Promise<any> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    const viewAsAdmin = isAdmin && query.admin === true;

    let result;
    if (viewAsAdmin) {
      result = await this.paymentRepo.findAll({
        skip,
        take: limit,
        status: query.status,
        search: query.search,
      });
    } else {
      result = await this.paymentRepo.findByCustomer({
        customerId: user.userId,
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

  async getAdminLogs(query: { page?: number; limit?: number; bookingId?: string; transactionId?: string }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const { data, total } = await this.paymentRepo.findLogs({
      skip,
      take: limit,
      bookingId: query.bookingId,
      transactionId: query.transactionId,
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

  async triggerSimulatorWebhook(body: { transactionRef: string; status: 'PAID' | 'FAILED' | 'CANCELLED' }) {
    const transaction = await this.paymentRepo.findByTransactionRef(body.transactionRef);
    if (!transaction) {
      throw new NotFoundException(`Transaction with ref ${body.transactionRef} not found`);
    }

    const grandTotal = Number(transaction.amount);

    const payload = {
      transactionRef: body.transactionRef,
      gatewayRef: `SIM-BB-${Math.floor(100000 + Math.random() * 900000)}`,
      amount: grandTotal,
      currency: transaction.currency,
      status: body.status,
      paymentMethod: transaction.paymentMethod,
      timestamp: new Date().toISOString(),
    };

    const serialized = JSON.stringify(payload);
    const signature = this.gatewayService.signPayload(serialized);

    const headers = {
      'x-balibank-signature': signature,
    };

    return this.handleWebhook(headers, serialized, payload);
  }

  async getWebhookLogs(query: { page?: number; limit?: number } = {}) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;
    const { data, total } = await this.paymentRepo.findWebhookLogs({ skip, take: limit });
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
}
