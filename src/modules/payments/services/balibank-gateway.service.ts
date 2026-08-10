import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  PaymentGateway,
  PaymentGatewayCheckoutResult,
  PaymentGatewayWebhookPayload,
} from '../interfaces/payment-gateway.interface';

/**
 * Bali Bank Payment Gateway implementation.
 *
 * Uses HMAC-SHA256 for webhook signature verification.
 * The checkout URL points to a local simulator page that mimics
 * the bank's hosted payment portal. When real credentials are
 * configured (BALIBANK_API_URL, BALIBANK_MERCHANT_ID, etc.) this
 * service can be updated to call the actual bank API.
 */
@Injectable()
export class BaliBankGatewayService implements PaymentGateway {
  private readonly webhookSecret: string;
  private readonly frontendBaseUrl: string;

  constructor() {
    this.webhookSecret = process.env.BALIBANK_WEBHOOK_SECRET || 'balibank-dev-webhook-secret-key';
    if (process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_APP_URL) {
      throw new Error('NEXT_PUBLIC_APP_URL environment variable is required in production');
    }
    this.frontendBaseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001';
  }

  async createCheckoutSession(params: {
    transactionRef: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    bookingNumber: string;
    customerEmail: string;
    successUrl: string;
    failureUrl: string;
    cancelUrl: string;
  }): Promise<PaymentGatewayCheckoutResult> {
    // In production, this would call the Bali Bank API to create a
    // hosted checkout session. For now, we build a simulator URL
    // that carries the transaction details as signed query parameters.

    const payload = JSON.stringify({
      transactionRef: params.transactionRef,
      amount: params.amount,
      currency: params.currency,
      paymentMethod: params.paymentMethod,
      bookingNumber: params.bookingNumber,
      customerEmail: params.customerEmail,
    });

    const token = this.signPayload(payload);

    const simulatorUrl = new URL(`${this.frontendBaseUrl}/dashboard/payments/simulator`);
    simulatorUrl.searchParams.set('transactionRef', params.transactionRef);
    simulatorUrl.searchParams.set('amount', String(params.amount));
    simulatorUrl.searchParams.set('currency', params.currency);
    simulatorUrl.searchParams.set('paymentMethod', params.paymentMethod);
    simulatorUrl.searchParams.set('bookingNumber', params.bookingNumber);
    simulatorUrl.searchParams.set('token', token);

    return {
      checkoutUrl: simulatorUrl.toString(),
      gatewaySessionId: `BBSESS-${params.transactionRef}`,
    };
  }

  verifyWebhookSignature(payload: string, signature: string): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex'),
    );
  }

  parseWebhookPayload(body: any): PaymentGatewayWebhookPayload {
    return {
      transactionRef: body.transactionRef,
      gatewayRef: body.gatewayRef,
      amount: Number(body.amount),
      currency: body.currency || 'USD',
      status: body.status,
      paymentMethod: body.paymentMethod || 'CARD',
      timestamp: body.timestamp || new Date().toISOString(),
    };
  }

  /**
   * Sign a payload string using HMAC-SHA256 and the webhook secret.
   */
  signPayload(payload: string): string {
    return crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');
  }
}
