import { Injectable } from '@nestjs/common';
import { EnterpriseLogger } from '../../../common/utils';

@Injectable()
export class EmailService {
  private readonly logger = new EnterpriseLogger('EmailService');

  async sendBookingConfirmationEmail(customerEmail: string, bookingDetails: {
    bookingNumber: string;
    packageName: string;
    travelDate: string;
    totalPrice: number;
    currency: string;
    adultCount: number;
    childCount: number;
    infantCount: number;
  }) {
    this.logger.info(`Sending Booking Confirmation Email to ${customerEmail}`, {
      bookingNumber: bookingDetails.bookingNumber,
      packageName: bookingDetails.packageName,
      travelDate: bookingDetails.travelDate,
      totalPrice: `${bookingDetails.currency} ${bookingDetails.totalPrice}`,
      partySize: `ADT: ${bookingDetails.adultCount}, CHD: ${bookingDetails.childCount}, INF: ${bookingDetails.infantCount}`,
    });
    // Simulating delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    return true;
  }

  async sendPaymentReceiptEmail(customerEmail: string, receiptDetails: {
    transactionRef: string;
    gatewayRef: string;
    amount: number;
    currency: string;
    paymentMethod: string;
    bookingNumber: string;
  }) {
    this.logger.info(`Sending Payment Receipt Email to ${customerEmail}`, {
      transactionRef: receiptDetails.transactionRef,
      gatewayRef: receiptDetails.gatewayRef,
      amount: `${receiptDetails.currency} ${receiptDetails.amount}`,
      paymentMethod: receiptDetails.paymentMethod,
      bookingNumber: receiptDetails.bookingNumber,
    });
    // Simulating delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    return true;
  }
}
