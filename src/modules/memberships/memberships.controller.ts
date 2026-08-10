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
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { MembershipsService } from './memberships.service';
import { GenerateMembershipDto } from './dto/generate-membership.dto';
import { ManageMembershipDto } from './dto/manage-membership.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/user.decorator';
import { UserSessionPayload } from '../../common/types';
import { RoleType, MembershipStatus } from '../../common/database';

@ApiTags('Memberships')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Controller({ path: 'memberships', version: '1' })
export class MembershipsController {
  constructor(private membershipsService: MembershipsService) {}

  @Post('generate')
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Manually trigger membership generation for a paid booking' })
  async generate(
    @Body() dto: GenerateMembershipDto
  ) {
    return this.membershipsService.createMembership(dto.bookingId);
  }

  @Get('my-membership')
  @Roles(RoleType.CUSTOMER)
  @ApiOperation({ summary: 'Get active membership passes belonging to the authenticated customer' })
  async getMyMembership(
    @CurrentUser('userId') userId: string
  ) {
    return this.membershipsService.getCustomerMemberships(userId);
  }

  @Get('admin/list')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'List and filter all platforms memberships passes (Admin only)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: MembershipStatus })
  async listAdmin(
    @CurrentUser() user: UserSessionPayload,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: MembershipStatus
  ) {
    return this.membershipsService.listMemberships(user, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
    });
  }

  @Put('admin/:id/suspend')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend an active membership pass (Admin only)' })
  async suspend(
    @Param('id') id: string,
    @Body() dto: ManageMembershipDto,
    @CurrentUser('userId') performedById: string
  ) {
    return this.membershipsService.suspendMembership(id, dto.notes || '', performedById);
  }

  @Put('admin/:id/activate')
  @Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a suspended membership pass (Admin only)' })
  async activate(
    @Param('id') id: string,
    @Body() dto: ManageMembershipDto,
    @CurrentUser('userId') performedById: string
  ) {
    return this.membershipsService.activateMembership(id, dto.notes || '', performedById);
  }

  @Get(':id')
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get membership pass metadata by ID (Customer owner / Admin)' })
  async getDetails(
    @Param('id') id: string,
    @CurrentUser() user: UserSessionPayload
  ) {
    return this.membershipsService.getMembership(id, user);
  }

  @Get(':id/qr')
  @Roles(RoleType.CUSTOMER, RoleType.ADMIN, RoleType.SUPER_ADMIN)
  @ApiOperation({ summary: 'Download membership secure QR code as a PNG file attachment' })
  async downloadQR(
    @Param('id') id: string,
    @CurrentUser() user: UserSessionPayload,
    @Res() res: Response
  ) {
    const membership = await this.membershipsService.getMembership(id, user);
    
    // Extract base64 image data from data URI prefix
    const base64Data = membership.qrCode.replace(/^data:image\/png;base64,/, '');
    const imgBuffer = Buffer.from(base64Data, 'base64');

    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Disposition': `attachment; filename=RAG-QR-${membership.membershipNumber}.png`,
      'Content-Length': imgBuffer.length,
    });
    res.end(imgBuffer);
  }
}
