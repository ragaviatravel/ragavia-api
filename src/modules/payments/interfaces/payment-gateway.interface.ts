/**
 * Abstract Payment Gateway Interface.
 *
 * Implementations provide the concrete logic for a specific payment provider
 * (e.g. Bali Bank, Stripe, etc). The PaymentService depends only on this
 * interface so that the gateway can be swapped via configuration.
 */
export interface PaymentGatewayCheckoutResult {
  /** URL the customer should be redirected to for completing payment */
  checkoutUrl: string;
  /** Reference ID used by the gateway to identify this session */
  gatewaySessionId?: string;
}

export interface PaymentGatewayWebhookPayload {
  transactionRef: string;
  gatewayRef: string;
  amount: number;
  currency: string;
  status: 'PAID' | 'FAILED' | 'CANCELLED';
  paymentMethod: string;
  timestamp: string;
}

export interface PaymentGateway {
  /**
   * Create a checkout session with the gateway.
   * Returns a URL the customer can be redirected to.
   */
  createCheckoutSession(params: {
    transactionRef: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    bookingNumber: string;
    customerEmail: string;
    successUrl: string;
    failureUrl: string;
    cancelUrl: string;
  }): Promise<PaymentGatewayCheckoutResult>;

  /**
   * Verify the HMAC signature of an incoming webhook request.
   * Returns true if the signature is valid.
   */
  verifyWebhookSignature(payload: string, signature: string): boolean;

  /**
   * Parse the raw webhook body into a structured payload.
   */
  parseWebhookPayload(body: any): PaymentGatewayWebhookPayload;

  /**
   * Initiate a refund for a previously paid transaction.
   * Placeholder for future implementation.
   */
  initiateRefund?(params: {
    gatewayRef: string;
    amount: number;
    currency: string;
    reason?: string;
  }): Promise<{ refundRef: string; status: string }>;
}
