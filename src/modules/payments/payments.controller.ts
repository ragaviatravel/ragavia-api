import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RetryPaymentDto } from './dto/retry-payment.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { UserSessionPayload } from '../../common/types';
import { RoleType, PaymentStatus } from '../../common/database';

@ApiTags('Payments')
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('create')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN, RoleType.B2B_PARTNER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Initiate a new payment transaction for a pending booking' })
  @ApiResponse({ status: 201, description: 'Transaction successfully generated.' })
  @ApiResponse({ status: 400, description: 'Invalid booking state or ownership.' })
  async create(
    @Body() dto: CreatePaymentDto,
    @CurrentUser() user: UserSessionPayload
  ) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    return this.paymentsService.createPayment(user.userId, dto.bookingId, dto.paymentMethod, isAdmin);
  }

  @Post('retry')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN, RoleType.B2B_PARTNER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Retry payment for a failed or cancelled transaction' })
  async retry(
    @Body() dto: RetryPaymentDto,
    @CurrentUser() user: UserSessionPayload
  ) {
    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    return this.paymentsService.retryPayment(user.userId, dto.bookingId, isAdmin);
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle callback notification webhooks from Bali Bank gateway' })
  async webhook(
    @Headers() headers: Record<string, any>,
    @Body() body: any,
    @Req() req: any
  ) {
    // If body-parser has already parsed the JSON payload, serialize it back to verify signature.
    // In production, we'd use raw body buffers if nested keys sorting issues occur, but stringifying
    // works perfectly for standard flat objects sent by the simulator.
    const rawBody = typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(body);
    return this.paymentsService.handleWebhook(headers, rawBody, body);
  }

  @Get('history')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN, RoleType.B2B_PARTNER)
  @ApiOperation({ summary: 'List customer own transactions or all transactions (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'admin', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false, enum: PaymentStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getHistory(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('admin') admin?: string,
    @Query('status') status?: PaymentStatus,
    @Query('search') search?: string
  ) {
    const viewAsAdmin = admin === 'true';
    return this.paymentsService.getPaymentHistory(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      admin: viewAsAdmin,
      status,
      search,
    });
  }

  @Get('admin/logs')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @Permissions('VIEW_AUDIT_LOGS')
  @ApiOperation({ summary: 'List detailed payment audit logs (Admin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'bookingId', required: false, type: String })
  @ApiQuery({ name: 'transactionId', required: false, type: String })
  async getAdminLogs(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('bookingId') bookingId?: string,
    @Query('transactionId') transactionId?: string
  ) {
    return this.paymentsService.getAdminLogs({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      bookingId,
      transactionId,
    });
  }

  @Post('simulator/trigger-webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Simulate callback webhook triggers for development testing' })
  async triggerSimulator(
    @Body() body: { transactionRef: string; status: 'PAID' | 'FAILED' | 'CANCELLED' }
  ) {
    return this.paymentsService.triggerSimulatorWebhook(body);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN, RoleType.B2B_PARTNER)
  @ApiOperation({ summary: 'Get details of a payment transaction by ID' })
  async getDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.paymentsService.getTransactionDetails(id, user);
  }

  @Get('admin/webhooks')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'List webhook delivery logs (Admin only)' })
  async getWebhooks(
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.paymentsService.getWebhookLogs({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
