import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { MembershipRepository } from './repositories/membership.repository';
import { BookingRepository } from '../booking/repositories/booking.repository';
import { MembershipStatus, BookingState, PaymentStatus, Membership } from '../../common/database';
import { UserSessionPayload } from '../../common/types';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';

@Injectable()
export class MembershipsService {
  private readonly qrSecret: string;

  constructor(
    private membershipRepo: MembershipRepository,
    private bookingRepo: BookingRepository
  ) {
    this.qrSecret = process.env.JWT_SECRET || 'ragavia-super-secret-dev-key-change-in-prod-123!';
  }

  async createMembership(bookingId: string): Promise<Membership> {
    // 1. Fetch booking details
    const booking = (await this.bookingRepo.findById(bookingId)) as any;
    if (!booking) {
      throw new NotFoundException(`Booking with ID ${bookingId} not found`);
    }

    // 2. Validate booking state (Only PAID and CONFIRMED bookings qualify)
    if (booking.status !== BookingState.CONFIRMED || booking.paymentStatus !== PaymentStatus.PAID) {
      throw new BadRequestException(
        `Booking is not eligible for membership. Booking Status: ${booking.status}, Payment Status: ${booking.paymentStatus}`
      );
    }

    // 3. Prevent duplicate memberships (Idempotency check)
    const existing = await this.membershipRepo.findByBookingId(bookingId);
    if (existing) {
      return existing;
    }

    // 4. Generate unique Membership Number (MEM-YYMMDD-XXXX)
    const travelDate = new Date(booking.travelDate);
    const year = String(travelDate.getFullYear()).slice(-2);
    const month = String(travelDate.getMonth() + 1).padStart(2, '0');
    const day = String(travelDate.getDate()).padStart(2, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const membershipNumber = `MEM-${year}${month}${day}-${rand}`;

    // 5. Generate Secure QR code token signature (HMAC-SHA256)
    // Avoids exposing internal database IDs.
    const signature = crypto
      .createHmac('sha256', this.qrSecret)
      .update(membershipNumber)
      .digest('hex');

    const qrPayload = `RAG-MEM:${membershipNumber}:${signature}`;

    // 6. Render payload to high-contrast Base64 QR Image Data URI
    let qrCodeBase64 = '';
    try {
      qrCodeBase64 = await QRCode.toDataURL(qrPayload, {
        margin: 1,
        width: 400,
        color: {
          dark: '#0f172a', // Slate 900
          light: '#ffffff',
        },
      });
    } catch (err: any) {
      throw new BadRequestException(`Failed to render secure QR Code: ${err.message}`);
    }

    // 7. Calculate Expiry Date (Travel Date + 30 days)
    const expiryDate = new Date(booking.travelDate);
    expiryDate.setDate(expiryDate.getDate() + 30);

    // 8. Commit to Database
    return this.membershipRepo.create({
      membershipNumber,
      customerId: booking.customerId,
      bookingId,
      packageId: booking.packageId,
      qrCode: qrCodeBase64,
      issueDate: new Date(),
      expiryDate,
      status: MembershipStatus.ACTIVE,
    });
  }

  async getMembership(id: string, user: UserSessionPayload): Promise<any> {
    const membership = (await this.membershipRepo.findById(id)) as any;
    if (!membership) {
      throw new NotFoundException(`Membership pass with ID ${id} not found`);
    }

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    if (!isAdmin && membership.customerId !== user.userId) {
      throw new ForbiddenException('You do not have access to view this membership pass');
    }

    return membership;
  }

  async getCustomerMemberships(userId: string): Promise<Membership[]> {
    return this.membershipRepo.findByCustomer(userId);
  }

  async listMemberships(
    user: UserSessionPayload,
    query: { page?: number; limit?: number; search?: string; status?: MembershipStatus }
  ): Promise<any> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const { data, total } = await this.membershipRepo.findAll({
      skip,
      take: limit,
      search: query.search,
      status: query.status,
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

  async suspendMembership(id: string, notes: string, performedById: string): Promise<Membership> {
    const membership = await this.membershipRepo.findById(id);
    if (!membership) {
      throw new NotFoundException(`Membership pass with ID ${id} not found`);
    }

    if (membership.status === MembershipStatus.SUSPENDED) {
      return membership;
    }

    return this.membershipRepo.updateStatus(
      id,
      MembershipStatus.SUSPENDED,
      'MEMBERSHIP_SUSPENDED',
      notes || 'Pass suspended by administrator request.',
      performedById
    );
  }

  async activateMembership(id: string, notes: string, performedById: string): Promise<Membership> {
    const membership = await this.membershipRepo.findById(id);
    if (!membership) {
      throw new NotFoundException(`Membership pass with ID ${id} not found`);
    }

    if (membership.status === MembershipStatus.ACTIVE) {
      return membership;
    }

    return this.membershipRepo.updateStatus(
      id,
      MembershipStatus.ACTIVE,
      'MEMBERSHIP_ACTIVATED',
      notes || 'Pass activated by administrator request.',
      performedById
    );
  }

  async cancelMembershipByBooking(bookingId: string, performedById?: string): Promise<any> {
    const membership = await this.membershipRepo.findByBookingId(bookingId);
    if (!membership) return null;

    if (membership.status === MembershipStatus.CANCELLED) return membership;

    return this.membershipRepo.updateStatus(
      membership.id,
      MembershipStatus.CANCELLED,
      'MEMBERSHIP_CANCELLED',
      'Associated travel booking was cancelled.',
      performedById
    );
  }

  /**
   * Cryptographically validates a QR payload code scanned from a customer pass.
   * Securely validates signature before pulling and returning membership databases info.
   */
  async validateQRCode(qrPayload: string, scannedById?: string): Promise<any> {
    if (!qrPayload || !qrPayload.startsWith('RAG-MEM:')) {
      throw new BadRequestException('Invalid QR code format');
    }

    const parts = qrPayload.split(':');
    if (parts.length !== 3) {
      throw new BadRequestException('Malformed secure QR code payload');
    }

    const [, membershipNumber, signature] = parts;

    // Verify HMAC signature
    const expectedSignature = crypto
      .createHmac('sha256', this.qrSecret)
      .update(membershipNumber)
      .digest('hex');

    const isValid = crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'hex'),
      Buffer.from(signature, 'hex')
    );

    if (!isValid) {
      throw new ForbiddenException('Tampered or invalid QR Code signature');
    }

    // Load membership from database
    const membership = (await this.membershipRepo.findByMembershipNumber(membershipNumber)) as any;
    if (!membership) {
      throw new NotFoundException('No active membership matches this QR pass');
    }

    let scanStatus: 'SUCCESS' | 'FAILED' = 'SUCCESS';
    let scanNotes = `QR verified successfully. Status: ${membership.status}`;

    if (membership.status !== MembershipStatus.ACTIVE) {
      scanStatus = 'FAILED';
      scanNotes = `Pass rejected due to inactive state: ${membership.status}`;
    }

    // Audit the check scan log
    await this.membershipRepo.createScanLog({
      membershipId: membership.id,
      scannedById,
      status: scanStatus,
      notes: scanNotes,
    });

    if (scanStatus === 'FAILED') {
      throw new BadRequestException(scanNotes);
    }

    return {
      valid: true,
      membership,
    };
  }
}
