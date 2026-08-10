import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { MerchantsService } from './merchants.service';
import { ValidateQrDto } from './dto/validate-qr.dto';
import { RedeemMembershipDto } from './dto/redeem-membership.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { UserSessionPayload } from '../../common/types';
import { RoleType } from '../../common/database';

@ApiTags('Merchants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'merchants', version: '1' })
export class MerchantsController {
  constructor(private merchantsService: MerchantsService) {}

  @Get('dashboard')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF)
  @ApiOperation({ summary: 'Get current merchant dashboard analytics cards' })
  async getDashboard(
    @CurrentUser('userId') userId: string
  ) {
    return this.merchantsService.getDashboard(userId);
  }

  @Post('validate-qr')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate scanned membership secure QR token' })
  async validate(
    @Body() dto: ValidateQrDto,
    @CurrentUser('userId') userId: string
  ) {
    return this.merchantsService.validateQR(userId, dto.qrPayload);
  }

  @Post('redeem')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Commit discount benefit redemption and log commissions' })
  async redeem(
    @Body() dto: RedeemMembershipDto,
    @CurrentUser('userId') userId: string
  ) {
    return this.merchantsService.redeem(userId, dto);
  }

  @Get('redemptions')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get redemption log history for merchant or all merchants (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'admin', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  async getRedemptions(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('admin') admin?: string,
    @Query('search') search?: string
  ) {
    const viewAsAdmin = admin === 'true';
    return this.merchantsService.getRedemptionHistory(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      admin: viewAsAdmin,
      search,
    });
  }

  @Get('commissions')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get commission ledger records for merchant or all merchants (Admin)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'admin', required: false, type: Boolean })
  async getCommissions(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('admin') admin?: string
  ) {
    const viewAsAdmin = admin === 'true';
    return this.merchantsService.getCommissionHistory(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      admin: viewAsAdmin,
    });
  }

  @Get('admin/list')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'List all registered merchant profiles (Admin only)' })
  async listMerchants(
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.merchantsService.listMerchants(user);
  }

  @Get('profile')
  @Roles(RoleType.MERCHANT_OWNER, RoleType.MERCHANT_STAFF)
  @ApiOperation({ summary: 'Get current merchant profile details' })
  async getProfile(
    @CurrentUser('userId') userId: string
  ) {
    return this.merchantsService.getProfile(userId);
  }

  @Put('profile')
  @Roles(RoleType.MERCHANT_OWNER)
  @ApiOperation({ summary: 'Update merchant profile details' })
  async updateProfile(
    @CurrentUser('userId') userId: string,
    @Body() dto: { businessName: string }
  ) {
    return this.merchantsService.updateProfile(userId, dto);
  }

  @Get('staff/list')
  @Roles(RoleType.MERCHANT_OWNER)
  @ApiOperation({ summary: 'List all staff members associated with merchant owner' })
  async listStaff(
    @CurrentUser('userId') userId: string
  ) {
    return this.merchantsService.listStaff(userId);
  }

  @Post('staff')
  @Roles(RoleType.MERCHANT_OWNER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a new merchant staff member' })
  async addStaff(
    @CurrentUser('userId') userId: string,
    @Body() dto: { email: string; name: string; password?: string }
  ) {
    return this.merchantsService.addStaff(userId, dto);
  }

  @Put('staff/:id')
  @Roles(RoleType.MERCHANT_OWNER)
  @ApiOperation({ summary: 'Update a merchant staff details' })
  async editStaff(
    @CurrentUser('userId') userId: string,
    @Param('id') staffProfileId: string,
    @Body() dto: { name: string; isActive?: boolean }
  ) {
    return this.merchantsService.editStaff(userId, staffProfileId, dto);
  }

  @Delete('staff/:id')
  @Roles(RoleType.MERCHANT_OWNER)
  @ApiOperation({ summary: 'Delete/remove a merchant staff member' })
  async deleteStaff(
    @CurrentUser('userId') userId: string,
    @Param('id') staffProfileId: string
  ) {
    return this.merchantsService.deleteStaff(userId, staffProfileId);
  }
}
