import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '../../common/database';
import { Response } from 'express';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(RoleType.ADMIN, RoleType.SUPER_ADMIN)
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get Executive Dashboard KPIs' })
  async getDashboard() {
    return this.reportsService.getDashboard();
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Get Bookings Report and Grouped Trends' })
  async getBookingsReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getBookingsReport(query);
  }

  @Get('payments')
  @ApiOperation({ summary: 'Get Payments Report and Gateway Statistics' })
  async getPaymentsReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getPaymentsReport(query);
  }

  @Get('memberships')
  @ApiOperation({ summary: 'Get Memberships Report and QR scan history' })
  async getMembershipsReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getMembershipsReport(query);
  }

  @Get('merchants')
  @ApiOperation({ summary: 'Get Merchant Redemptions, top performers and trends' })
  async getMerchantReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getMerchantReport(query);
  }

  @Get('b2b')
  @ApiOperation({ summary: 'Get B2B agent sales, settlements and commission summaries' })
  async getB2BReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getB2BReport(query);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get Consolidated charts time-series trends' })
  async getAnalytics(@Query() query: ReportQueryDto) {
    return this.reportsService.getAnalytics(query);
  }

  @Get('export')
  @ApiOperation({ summary: 'Export reports as PDF, Excel or CSV files' })
  async export(
    @Query() query: ReportQueryDto,
    @Query('type') type: string,
    @Query('format') format: string,
    @Res() res: Response
  ) {
    const exportResult = await this.reportsService.exportData(type, format, query);
    res.setHeader('Content-Type', exportResult.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${type}_report_${Date.now()}.${exportResult.extension}"`
    );

    if (exportResult.mimeType === 'application/pdf') {
      res.end(exportResult.fileContent);
    } else {
      res.send(exportResult.fileContent);
    }
  }
}
