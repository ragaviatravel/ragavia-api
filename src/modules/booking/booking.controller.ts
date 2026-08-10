import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { BookingService } from './booking.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { UserSessionPayload } from '../../common/types';
import { RoleType, BookingState, PaymentStatus } from '../../common/database';

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'bookings', version: '1' })
export class BookingController {
  constructor(private bookingService: BookingService) {}

  @Post()
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new travel booking (Customer)' })
  @ApiResponse({ status: 201, description: 'Booking successfully created.' })
  @ApiResponse({ status: 400, description: 'Invalid validation fields or seat availability constraints.' })
  async create(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.bookingService.createBooking(user.userId, dto);
  }

  @Get('my-bookings')
  @Roles(RoleType.CUSTOMER)
  @ApiOperation({ summary: 'List customer own booking history' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: BookingState })
  @ApiQuery({ name: 'search', required: false, type: String })
  async listMyBookings(
    @CurrentUser('userId') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: BookingState,
    @Query('search') search?: string
  ) {
    return this.bookingService.listCustomerBookings(userId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
  }

  @Get('admin/list')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @Permissions('MANAGE_BOOKINGS')
  @ApiOperation({ summary: 'List all platform bookings (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: BookingState })
  @ApiQuery({ name: 'paymentStatus', required: false, enum: PaymentStatus })
  @ApiQuery({ name: 'packageId', required: false, type: String })
  @ApiQuery({ name: 'sortBy', required: false, type: String })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  async listAdminBookings(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: BookingState,
    @Query('paymentStatus') paymentStatus?: PaymentStatus,
    @Query('packageId') packageId?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc'
  ) {
    return this.bookingService.listAdminBookings({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
      paymentStatus,
      packageId,
      sortBy,
      sortOrder,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking details by ID (Customer / Admin)' })
  async getDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.bookingService.getBookingDetails(id, user);
  }

  @Get('number/:bookingNumber')
  @ApiOperation({ summary: 'Get booking details by Booking Number (Customer / Admin)' })
  async getByNumber(
    @Param('bookingNumber') bookingNumber: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.bookingService.getBookingByNumber(bookingNumber, user);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel booking (Customer / Admin)' })
  async cancel(
    @Param('id') id: string,
    @CurrentUser() user: UserSessionPayload,
    @Body('notes') notes?: string
  ) {
    return this.bookingService.cancelBooking(id, user, notes);
  }

  @Put('admin/:id/status')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @Permissions('MANAGE_BOOKINGS')
  @ApiOperation({ summary: 'Update booking status (Admin)' })
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBookingStatusDto,
    @CurrentUser('userId') performedByUserId: string
  ) {
    return this.bookingService.updateBookingStatus(id, dto, performedByUserId);
  }
}
