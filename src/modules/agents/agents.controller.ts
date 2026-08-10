import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AgentsService } from './agents.service';
import { CreateAgentCustomerDto } from './dto/create-agent-customer.dto';
import { CreateAgentBookingDto } from './dto/create-agent-booking.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { UserSessionPayload } from '../../common/types';
import { RoleType } from '../../common/database';

@ApiTags('Agents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'agents', version: '1' })
export class AgentsController {
  constructor(private agentsService: AgentsService) {}

  @Get('dashboard')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: 'Get B2B travel agent dashboard statistics' })
  async getDashboard(
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.getDashboard(userId);
  }

  @Post('customers')
  @Roles(RoleType.B2B_PARTNER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new customer under this agency' })
  async createCustomer(
    @Body() dto: CreateAgentCustomerDto,
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.createCustomer(userId, dto);
  }

  @Put('customers/:id')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: "Update customer profile details" })
  async updateCustomer(
    @Param('id') customerId: string,
    @Body() dto: { phoneNumber?: string },
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.updateCustomer(userId, customerId, dto);
  }

  @Get('customers')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: "List and search agent's registered customers" })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getCustomers(
    @CurrentUser('userId') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string
  ) {
    return this.agentsService.listCustomers(userId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
    });
  }

  @Get('customers/:id')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: 'Get single B2B customer profile with historical bookings' })
  async getCustomer(
    @Param('id') customerId: string,
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.getCustomerDetails(userId, customerId);
  }

  @Post('bookings')
  @Roles(RoleType.B2B_PARTNER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Checkout a booking on behalf of an agency traveler' })
  async createBooking(
    @Body() dto: CreateAgentBookingDto,
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.createBooking(userId, dto);
  }

  @Get('bookings')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: "List and search B2B agency bookings" })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getBookings(
    @CurrentUser('userId') userId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string
  ) {
    return this.agentsService.listBookings(userId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
    });
  }

  @Get('bookings/:id')
  @Roles(RoleType.B2B_PARTNER)
  @ApiOperation({ summary: 'Get B2B booking details by ID' })
  async getBooking(
    @Param('id') bookingId: string,
    @CurrentUser('userId') userId: string
  ) {
    return this.agentsService.getBookingDetails(userId, bookingId);
  }

  @Post('bookings/:id/cancel')
  @Roles(RoleType.B2B_PARTNER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel B2B booking' })
  async cancelBooking(
    @Param('id') bookingId: string,
    @Body('notes') notes: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.cancelBooking(user, bookingId, notes);
  }

  @Get('commissions')
  @Roles(RoleType.B2B_PARTNER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get B2B agent commissions' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'admin', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false, type: String })
  async getCommissions(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('admin') admin?: string,
    @Query('status') status?: string
  ) {
    const viewAsAdmin = admin === 'true';
    return this.agentsService.listCommissions(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      admin: viewAsAdmin,
      status,
    });
  }

  @Get('settlements')
  @Roles(RoleType.B2B_PARTNER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get commission statements / settlement history' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'admin', required: false, type: Boolean })
  async getSettlements(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('admin') admin?: string
  ) {
    const viewAsAdmin = admin === 'true';
    return this.agentsService.listSettlements(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      admin: viewAsAdmin,
    });
  }

  @Put('admin/commissions/:id/approve')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Approve agent commission payout (Admin)' })
  async approveCommission(
    @Param('id') commissionId: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.approveCommission(user, commissionId);
  }

  @Post('admin/settlements')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Package approved commissions into a single settlement statement (Admin)' })
  async createSettlement(
    @Body() dto: { agentId: string; commissionIds: string[]; paymentMethod: string; notes?: string },
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.createSettlement(user, dto);
  }

  @Put('admin/settlements/:id/pay')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Disburse and pay settlement balance (Admin)' })
  async paySettlement(
    @Param('id') settlementId: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.paySettlement(user, settlementId);
  }

  @Get('admin/list')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'List all B2B agent profiles (Admin)' })
  async listAgents(
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.listAgents(user);
  }

  @Put('admin/:id/status')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update B2B Agent status (Suspend / Activate)' })
  async updateStatus(
    @Param('id') agentId: string,
    @Body() dto: { status: 'ACTIVE' | 'SUSPENDED' },
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.updateAgentStatus(user, agentId, dto.status);
  }

  @Delete('admin/:id')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete B2B Agent profile (Soft Delete)' })
  async deleteAgent(
    @Param('id') agentId: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.deleteAgent(user, agentId);
  }

  @Post('admin')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new B2B travel agent profile (Admin)' })
  async createAgent(
    @Body() dto: {
      email: string;
      password?: string;
      companyName: string;
      companyRegNumber?: string;
      creditLimit?: number;
    },
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.createAgent(user, dto);
  }

  @Put('admin/:id')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update B2B Agent profile details (Admin)' })
  async updateAgent(
    @Param('id') agentId: string,
    @Body() dto: {
      companyName?: string;
      companyRegNumber?: string;
      creditLimit?: number;
      commissionRate?: number;
    },
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.agentsService.updateAgentDetails(user, agentId, dto);
  }
}
