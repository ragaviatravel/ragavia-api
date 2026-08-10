import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ExportService } from './services/export.service';
import { ReportQueryDto, ReportInterval } from './dto/report-query.dto';
import { BookingState, PaymentStatus, MembershipStatus, Prisma } from '../../common/database';

@Injectable()
export class ReportsService {
  constructor(
    private prisma: PrismaService,
    private exportService: ExportService
  ) {}

  /**
   * Helper to format dates into grouping keys (daily, weekly, monthly, yearly).
   */
  private formatGroupKey(date: Date, interval: ReportInterval): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');

    if (interval === ReportInterval.DAILY) return `${y}-${m}-${d}`;
    if (interval === ReportInterval.MONTHLY) return `${y}-${m}`;
    if (interval === ReportInterval.YEARLY) return `${y}`;
    if (interval === ReportInterval.WEEKLY) {
      const tempDate = new Date(date.getTime());
      tempDate.setHours(0, 0, 0, 0);
      // Set to nearest Thursday to find week index
      tempDate.setDate(tempDate.getDate() + 3 - ((tempDate.getDay() + 6) % 7));
      const week1 = new Date(tempDate.getFullYear(), 0, 4);
      const weekNum = 1 + Math.round(((tempDate.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
      return `${tempDate.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
    }
    return `${y}-${m}-${d}`;
  }

  /**
   * Executive Dashboard KPIs
   */
  async getDashboard() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    // 1. Revenue totals (sum of paid bookings)
    const [totalRevSum, todayRevSum, monthlyRevSum] = await Promise.all([
      this.prisma.client.bookingPrice.aggregate({
        _sum: { grandTotal: true },
        where: { booking: { paymentStatus: PaymentStatus.PAID, deletedAt: null } },
      }),
      this.prisma.client.bookingPrice.aggregate({
        _sum: { grandTotal: true },
        where: {
          booking: {
            paymentStatus: PaymentStatus.PAID,
            updatedAt: { gte: today },
            deletedAt: null,
          },
        },
      }),
      this.prisma.client.bookingPrice.aggregate({
        _sum: { grandTotal: true },
        where: {
          booking: {
            paymentStatus: PaymentStatus.PAID,
            updatedAt: { gte: startOfMonth },
            deletedAt: null,
          },
        },
      }),
    ]);

    // 2. Count queries
    const [
      totalBookings,
      activeMemberships,
      qrRedemptions,
      pendingPayments,
      failedPayments,
      b2bBookings,
    ] = await Promise.all([
      this.prisma.client.booking.count({ where: { deletedAt: null } }),
      this.prisma.client.membership.count({ where: { status: MembershipStatus.ACTIVE, deletedAt: null } }),
      this.prisma.client.merchantRedemption.count({ where: { deletedAt: null } }),
      this.prisma.client.booking.count({ where: { paymentStatus: PaymentStatus.PENDING, deletedAt: null } }),
      this.prisma.client.booking.count({ where: { paymentStatus: PaymentStatus.FAILED, deletedAt: null } }),
      this.prisma.client.booking.count({ where: { agentId: { not: null }, deletedAt: null } }),
    ]);

    // 3. Agent commissions aggregation
    const [commissionSum, pendingCommissionSum] = await Promise.all([
      this.prisma.client.agentCommission.aggregate({
        _sum: { amount: true },
        where: { deletedAt: null },
      }),
      this.prisma.client.agentCommission.aggregate({
        _sum: { amount: true },
        where: { status: 'PENDING', deletedAt: null },
      }),
    ]);

    return {
      totalRevenue: Number(totalRevSum._sum.grandTotal || 0),
      todayRevenue: Number(todayRevSum._sum.grandTotal || 0),
      monthlyRevenue: Number(monthlyRevSum._sum.grandTotal || 0),
      totalBookings,
      activeMemberships,
      qrRedemptions,
      pendingPayments,
      failedPayments,
      merchantTransactions: qrRedemptions,
      b2bBookings,
      agentCommissions: Number(commissionSum._sum.amount || 0),
      settlementPending: Number(pendingCommissionSum._sum.amount || 0),
    };
  }

  /**
   * Booking Reports
   */
  async getBookingsReport(query: ReportQueryDto) {
    const where: Prisma.BookingWhereInput = { deletedAt: null };

    if (query.startDate || query.endDate) {
      where.bookingDate = {};
      if (query.startDate) where.bookingDate.gte = new Date(query.startDate);
      if (query.endDate) where.bookingDate.lte = new Date(query.endDate);
    }
    if (query.packageId) {
      where.packageId = query.packageId;
    }
    if (query.destinationId) {
      where.package = { destinationId: query.destinationId };
    }
    if (query.status) {
      where.status = query.status as BookingState;
    }
    if (query.paymentStatus) {
      where.paymentStatus = query.paymentStatus as PaymentStatus;
    }

    const [total, bookings] = await Promise.all([
      this.prisma.client.booking.count({ where }),
      this.prisma.client.booking.findMany({
        where,
        include: {
          price: true,
          package: { select: { name: true, code: true } },
          customer: { select: { email: true } },
          agent: { select: { companyName: true } },
        },
        orderBy: { bookingDate: 'desc' },
        ...(query.page && query.limit && {
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      }),
    ]);

    // Aggregate summary over all matching bookings
    const allBookingsForSummary = await this.prisma.client.booking.findMany({
      where,
      include: { price: true },
    });

    let totalRevenue = 0;
    let totalPassengers = 0;
    allBookingsForSummary.forEach(b => {
      if (b.paymentStatus === PaymentStatus.PAID) {
        totalRevenue += Number(b.price?.grandTotal || 0);
      }
      totalPassengers += b.adultCount + b.childCount + b.infantCount;
    });

    const averageBookingValue = allBookingsForSummary.length > 0
      ? totalRevenue / allBookingsForSummary.length
      : 0;

    // Build trend
    const trendMap = new Map<string, { bookings: number; revenue: number }>();
    allBookingsForSummary.forEach(b => {
      const key = this.formatGroupKey(b.bookingDate, query.interval || ReportInterval.DAILY);
      const current = trendMap.get(key) || { bookings: 0, revenue: 0 };
      current.bookings += 1;
      if (b.paymentStatus === PaymentStatus.PAID) {
        current.revenue += Number(b.price?.grandTotal || 0);
      }
      trendMap.set(key, current);
    });

    const trends = Array.from(trendMap.entries())
      .map(([date, val]) => ({
        date,
        bookings: val.bookings,
        revenue: Number(val.revenue.toFixed(2)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      summary: {
        totalBookings: allBookingsForSummary.length,
        totalPassengers,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        averageBookingValue: Number(averageBookingValue.toFixed(2)),
      },
      trends,
      data: bookings,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 100,
        totalPages: query.limit ? Math.ceil(total / query.limit) : 1,
      },
    };
  }

  /**
   * Payment Reports
   */
  async getPaymentsReport(query: ReportQueryDto) {
    const where: Prisma.PaymentTransactionWhereInput = {};

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }
    if (query.paymentStatus) {
      where.status = query.paymentStatus as PaymentStatus;
    }

    const [total, transactions] = await Promise.all([
      this.prisma.client.paymentTransaction.count({ where }),
      this.prisma.client.paymentTransaction.findMany({
        where,
        include: {
          booking: {
            select: {
              bookingNumber: true,
              customer: { select: { email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...(query.page && query.limit && {
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      }),
    ]);

    // Aggregate summary statistics
    const allTransactions = await this.prisma.client.paymentTransaction.findMany({ where });

    let successfulCount = 0;
    let successfulAmount = 0;
    let failedCount = 0;
    let failedAmount = 0;
    let pendingCount = 0;
    let pendingAmount = 0;
    let refundedCount = 0;
    let refundedAmount = 0;

    const gatewayStatsMap = new Map<string, { count: number; amount: number }>();

    allTransactions.forEach(t => {
      const amt = Number(t.amount);
      if (t.status === PaymentStatus.PAID) {
        successfulCount++;
        successfulAmount += amt;
      } else if (t.status === PaymentStatus.FAILED) {
        failedCount++;
        failedAmount += amt;
      } else if (t.status === PaymentStatus.PENDING) {
        pendingCount++;
        pendingAmount += amt;
      } else if (t.status === PaymentStatus.REFUNDED) {
        refundedCount++;
        refundedAmount += amt;
      }

      const method = t.paymentMethod || 'UNKNOWN';
      const stats = gatewayStatsMap.get(method) || { count: 0, amount: 0 };
      stats.count += 1;
      if (t.status === PaymentStatus.PAID) {
        stats.amount += amt;
      }
      gatewayStatsMap.set(method, stats);
    });

    const gatewayStatistics = Array.from(gatewayStatsMap.entries()).map(([method, val]) => ({
      method,
      count: val.count,
      totalAmount: Number(val.amount.toFixed(2)),
    }));

    return {
      summary: {
        successful: { count: successfulCount, amount: Number(successfulAmount.toFixed(2)) },
        failed: { count: failedCount, amount: Number(failedAmount.toFixed(2)) },
        pending: { count: pendingCount, amount: Number(pendingAmount.toFixed(2)) },
        refunded: { count: refundedCount, amount: Number(refundedAmount.toFixed(2)) }, // Future-ready
      },
      gatewayStatistics,
      data: transactions,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 100,
        totalPages: query.limit ? Math.ceil(total / query.limit) : 1,
      },
    };
  }

  /**
   * Membership Reports
   */
  async getMembershipsReport(query: ReportQueryDto) {
    const where: Prisma.MembershipWhereInput = { deletedAt: null };

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }
    if (query.status) {
      where.status = query.status as MembershipStatus;
    }

    const [total, memberships] = await Promise.all([
      this.prisma.client.membership.count({ where }),
      this.prisma.client.membership.findMany({
        where,
        include: {
          customer: { select: { email: true } },
          package: { select: { name: true } },
          _count: { select: { qrScanLogs: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...(query.page && query.limit && {
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      }),
    ]);

    const allMemberships = await this.prisma.client.membership.findMany({
      where,
      include: { _count: { select: { qrScanLogs: true } } },
    });

    let activeCount = 0;
    let expiredCount = 0;
    let suspendedCount = 0;
    let cancelledCount = 0;
    let totalQRScans = 0;

    const growthMap = new Map<string, number>();

    allMemberships.forEach(m => {
      if (m.status === MembershipStatus.ACTIVE) activeCount++;
      else if (m.status === MembershipStatus.EXPIRED) expiredCount++;
      else if (m.status === MembershipStatus.SUSPENDED) suspendedCount++;
      else if (m.status === MembershipStatus.CANCELLED) cancelledCount++;

      totalQRScans += m._count.qrScanLogs;

      const key = this.formatGroupKey(m.createdAt, query.interval || ReportInterval.MONTHLY);
      growthMap.set(key, (growthMap.get(key) || 0) + 1);
    });

    const growthTrend = Array.from(growthMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      summary: {
        active: activeCount,
        expired: expiredCount,
        suspended: suspendedCount,
        cancelled: cancelledCount,
        totalQRDownloads: allMemberships.length, // Each active membership gets a QR
        totalQRScans,
      },
      growthTrend,
      data: memberships,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 100,
        totalPages: query.limit ? Math.ceil(total / query.limit) : 1,
      },
    };
  }

  /**
   * Merchant Reports
   */
  async getMerchantReport(query: ReportQueryDto) {
    const where: Prisma.MerchantRedemptionWhereInput = { deletedAt: null };

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }

    const [total, redemptions] = await Promise.all([
      this.prisma.client.merchantRedemption.count({ where }),
      this.prisma.client.merchantRedemption.findMany({
        where,
        include: {
          merchant: { select: { businessName: true, merchantType: true } },
          membership: { select: { membershipNumber: true, customer: { select: { email: true } } } },
          commission: true,
        },
        orderBy: { createdAt: 'desc' },
        ...(query.page && query.limit && {
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      }),
    ]);

    const allRedemptions = await this.prisma.client.merchantRedemption.findMany({
      where,
      include: { merchant: true, commission: true },
    });

    let totalDiscountsGiven = 0;
    let totalCommissionsGenerated = 0;
    let totalBillAmount = 0;

    const merchantAgg = new Map<
      string,
      { id: string; name: string; count: number; bill: number; discount: number; commission: number }
    >();

    const trendMap = new Map<string, number>();

    allRedemptions.forEach(r => {
      const bill = Number(r.billAmount);
      const disc = Number(r.discountAmount);
      const comm = Number(r.commission?.amount || 0);

      totalBillAmount += bill;
      totalDiscountsGiven += disc;
      totalCommissionsGenerated += comm;

      // Group by merchant
      const mId = r.merchantId;
      const mName = r.merchant?.businessName || 'Unknown Merchant';
      const curr = merchantAgg.get(mId) || {
        id: mId,
        name: mName,
        count: 0,
        bill: 0,
        discount: 0,
        commission: 0,
      };
      curr.count += 1;
      curr.bill += bill;
      curr.discount += disc;
      curr.commission += comm;
      merchantAgg.set(mId, curr);

      // Trend
      const key = this.formatGroupKey(r.createdAt, query.interval || ReportInterval.DAILY);
      trendMap.set(key, (trendMap.get(key) || 0) + 1);
    });

    const topMerchants = Array.from(merchantAgg.values())
      .map(m => ({
        merchantId: m.id,
        businessName: m.name,
        redemptionCount: m.count,
        totalBillAmount: Number(m.bill.toFixed(2)),
        totalDiscount: Number(m.discount.toFixed(2)),
        totalCommission: Number(m.commission.toFixed(2)),
      }))
      .sort((a, b) => b.redemptionCount - a.redemptionCount)
      .slice(0, 10);

    const redemptionTrends = Array.from(trendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      summary: {
        totalRedemptions: allRedemptions.length,
        totalBillAmount: Number(totalBillAmount.toFixed(2)),
        totalDiscountsGiven: Number(totalDiscountsGiven.toFixed(2)),
        totalCommissionsGenerated: Number(totalCommissionsGenerated.toFixed(2)),
      },
      topMerchants,
      redemptionTrends,
      data: redemptions,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 100,
        totalPages: query.limit ? Math.ceil(total / query.limit) : 1,
      },
    };
  }

  /**
   * B2B Reports
   */
  async getB2BReport(query: ReportQueryDto) {
    const where: Prisma.AgentCommissionWhereInput = { deletedAt: null };

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) where.createdAt.gte = new Date(query.startDate);
      if (query.endDate) where.createdAt.lte = new Date(query.endDate);
    }

    const [total, commissions] = await Promise.all([
      this.prisma.client.agentCommission.count({ where }),
      this.prisma.client.agentCommission.findMany({
        where,
        include: {
          agent: { select: { companyName: true, status: true } },
          booking: {
            select: {
              bookingNumber: true,
              bookingDate: true,
              price: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...(query.page && query.limit && {
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      }),
    ]);

    const allCommissions = await this.prisma.client.agentCommission.findMany({
      where,
      include: { agent: true, booking: { include: { price: true } } },
    });

    let pendingSettlement = 0;
    let paidSettlement = 0;
    let totalCommissions = 0;

    const agentAgg = new Map<
      string,
      { id: string; name: string; bookings: number; sales: number; commission: number }
    >();

    const trendMap = new Map<string, number>();

    allCommissions.forEach(c => {
      const commAmount = Number(c.amount);
      const bookingSales = Number(c.booking?.price?.grandTotal || 0);

      totalCommissions += commAmount;

      if (c.status === 'PAID') {
        paidSettlement += commAmount;
      } else {
        pendingSettlement += commAmount;
      }

      // Group by agent
      const aId = c.agentId;
      const aName = c.agent?.companyName || 'Unknown Agent';
      const curr = agentAgg.get(aId) || {
        id: aId,
        name: aName,
        bookings: 0,
        sales: 0,
        commission: 0,
      };
      curr.bookings += 1;
      curr.sales += bookingSales;
      curr.commission += commAmount;
      agentAgg.set(aId, curr);

      // Trend key
      const key = this.formatGroupKey(c.createdAt, query.interval || ReportInterval.DAILY);
      trendMap.set(key, (trendMap.get(key) || 0) + commAmount);
    });

    const topAgents = Array.from(agentAgg.values())
      .map(a => ({
        agentId: a.id,
        companyName: a.name,
        totalBookings: a.bookings,
        totalSales: Number(a.sales.toFixed(2)),
        totalCommission: Number(a.commission.toFixed(2)),
      }))
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 10);

    const commissionTrends = Array.from(trendMap.entries())
      .map(([date, amount]) => ({ date, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      summary: {
        totalCommissions: Number(totalCommissions.toFixed(2)),
        pendingSettlements: Number(pendingSettlement.toFixed(2)),
        paidSettlements: Number(paidSettlement.toFixed(2)),
      },
      topAgents,
      commissionTrends,
      data: commissions,
      meta: {
        total,
        page: query.page || 1,
        limit: query.limit || 100,
        totalPages: query.limit ? Math.ceil(total / query.limit) : 1,
      },
    };
  }

  /**
   * Analytics Trends endpoint
   */
  async getAnalytics(query: ReportQueryDto) {
    const rangeWhere: any = {};
    if (query.startDate || query.endDate) {
      rangeWhere.bookingDate = {};
      if (query.startDate) rangeWhere.bookingDate.gte = new Date(query.startDate);
      if (query.endDate) rangeWhere.bookingDate.lte = new Date(query.endDate);
    }

    // 1. Revenue & Booking trends (using paid bookings)
    const bookings = await this.prisma.client.booking.findMany({
      where: {
        deletedAt: null,
        paymentStatus: PaymentStatus.PAID,
        ...rangeWhere,
      },
      include: { price: true },
    });

    const revTrendMap = new Map<string, { revenue: number; bookings: number }>();
    bookings.forEach(b => {
      const key = this.formatGroupKey(b.bookingDate, query.interval || ReportInterval.MONTHLY);
      const val = revTrendMap.get(key) || { revenue: 0, bookings: 0 };
      val.bookings += 1;
      val.revenue += Number(b.price?.grandTotal || 0);
      revTrendMap.set(key, val);
    });

    const revenueTrend = Array.from(revTrendMap.entries())
      .map(([date, v]) => ({ date, revenue: Number(v.revenue.toFixed(2)), bookings: v.bookings }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 2. Destination Popularity (by booking counts)
    const destPopularityRaw = await this.prisma.client.booking.groupBy({
      by: ['packageId'],
      _count: { id: true },
      where: { deletedAt: null, paymentStatus: PaymentStatus.PAID },
    });

    const packages = await this.prisma.client.package.findMany({
      where: { id: { in: destPopularityRaw.map(d => d.packageId) } },
      include: { destination: true },
    });

    const packageMap = new Map(packages.map(p => [p.id, p]));
    const destPopularityMap = new Map<string, number>();
    const packagePopularityMap = new Map<string, number>();

    destPopularityRaw.forEach(d => {
      const pkg = packageMap.get(d.packageId);
      if (pkg) {
        const destName = pkg.destination?.name || 'Unknown';
        destPopularityMap.set(destName, (destPopularityMap.get(destName) || 0) + d._count.id);
        packagePopularityMap.set(pkg.name, (packagePopularityMap.get(pkg.name) || 0) + d._count.id);
      }
    });

    const destinationPopularity = Array.from(destPopularityMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const packagePopularity = Array.from(packagePopularityMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 3. Merchant Activity redemptions count
    const merchantActivityRaw = await this.prisma.client.merchantRedemption.groupBy({
      by: ['merchantId'],
      _count: { id: true },
      where: { deletedAt: null },
    });

    const merchantProfiles = await this.prisma.client.merchantProfile.findMany({
      where: { id: { in: merchantActivityRaw.map(m => m.merchantId) } },
    });
    const merchantMap = new Map(merchantProfiles.map(m => [m.id, m]));

    const merchantActivity = merchantActivityRaw
      .map(m => ({
        name: merchantMap.get(m.merchantId)?.businessName || 'Unknown Merchant',
        count: m._count.id,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 4. Payment success rate
    const pSuccessRaw = await this.prisma.client.paymentTransaction.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    const paymentSuccessRate = pSuccessRaw.map(p => ({
      status: p.status,
      count: p._count.id,
    }));

    return {
      revenueTrend,
      destinationPopularity,
      packagePopularity,
      merchantActivity,
      paymentSuccessRate,
    };
  }

  /**
   * Export handler
   */
  async exportData(type: string, format: string, query: ReportQueryDto) {
    const title = `${type.toUpperCase()} REPORT`;

    if (type === 'bookings') {
      const report = await this.getBookingsReport({ ...query, page: undefined, limit: undefined });
      const headers = [
        'Booking Number',
        'Customer Email',
        'Package Code',
        'Package Name',
        'Booking Date',
        'Travel Date',
        'Adults',
        'Children',
        'Infants',
        'Booking Status',
        'Payment Status',
        'Grand Total',
      ];
      const rows = report.data.map((b: any) => [
        b.bookingNumber,
        b.customer?.email || '',
        b.package?.code || '',
        b.package?.name || '',
        new Date(b.bookingDate).toLocaleDateString(),
        new Date(b.travelDate).toLocaleDateString(),
        b.adultCount,
        b.childCount,
        b.infantCount,
        b.status,
        b.paymentStatus,
        `$${Number(b.price?.grandTotal || 0).toFixed(2)}`,
      ]);

      if (format === 'csv') return { mimeType: 'text/csv', fileContent: this.exportService.convertToCSV(headers, rows), extension: 'csv' };
      if (format === 'excel') return { mimeType: 'application/vnd.ms-excel', fileContent: this.exportService.convertToExcel(title, headers, rows), extension: 'xls' };
      const pdfBuffer = await this.exportService.generatePDF(title, headers, rows);
      return { mimeType: 'application/pdf', fileContent: pdfBuffer, extension: 'pdf' };
    }

    if (type === 'payments') {
      const report = await this.getPaymentsReport({ ...query, page: undefined, limit: undefined });
      const headers = [
        'Transaction Ref',
        'Gateway Ref',
        'Booking Number',
        'Customer Email',
        'Amount',
        'Currency',
        'Method',
        'Status',
        'Date',
      ];
      const rows = report.data.map((t: any) => [
        t.transactionRef,
        t.gatewayRef || '',
        t.booking?.bookingNumber || '',
        t.booking?.customer?.email || '',
        `$${Number(t.amount).toFixed(2)}`,
        t.currency,
        t.paymentMethod,
        t.status,
        new Date(t.createdAt).toLocaleString(),
      ]);

      if (format === 'csv') return { mimeType: 'text/csv', fileContent: this.exportService.convertToCSV(headers, rows), extension: 'csv' };
      if (format === 'excel') return { mimeType: 'application/vnd.ms-excel', fileContent: this.exportService.convertToExcel(title, headers, rows), extension: 'xls' };
      const pdfBuffer = await this.exportService.generatePDF(title, headers, rows);
      return { mimeType: 'application/pdf', fileContent: pdfBuffer, extension: 'pdf' };
    }

    if (type === 'memberships') {
      const report = await this.getMembershipsReport({ ...query, page: undefined, limit: undefined });
      const headers = [
        'Membership Number',
        'Customer Email',
        'Package Name',
        'QR Scans count',
        'Status',
        'Issue Date',
        'Expiry Date',
      ];
      const rows = report.data.map((m: any) => [
        m.membershipNumber,
        m.customer?.email || '',
        m.package?.name || '',
        m._count?.qrScanLogs || 0,
        m.status,
        new Date(m.issueDate).toLocaleDateString(),
        new Date(m.expiryDate).toLocaleDateString(),
      ]);

      if (format === 'csv') return { mimeType: 'text/csv', fileContent: this.exportService.convertToCSV(headers, rows), extension: 'csv' };
      if (format === 'excel') return { mimeType: 'application/vnd.ms-excel', fileContent: this.exportService.convertToExcel(title, headers, rows), extension: 'xls' };
      const pdfBuffer = await this.exportService.generatePDF(title, headers, rows);
      return { mimeType: 'application/pdf', fileContent: pdfBuffer, extension: 'pdf' };
    }

    if (type === 'merchants') {
      const report = await this.getMerchantReport({ ...query, page: undefined, limit: undefined });
      const headers = [
        'Merchant Profile',
        'Redeemed By Customer',
        'Pass Number',
        'Bill Amount',
        'Discount Applied',
        'Final Bill',
        'Commission Value',
        'Settlement Status',
        'Redeemed Date',
      ];
      const rows = report.data.map((r: any) => [
        r.merchant?.businessName || '',
        r.membership?.customer?.email || '',
        r.membership?.membershipNumber || '',
        `$${Number(r.billAmount).toFixed(2)}`,
        `$${Number(r.discountAmount).toFixed(2)} (${r.discountType === 'PERCENTAGE' ? r.discountValue + '%' : 'Fixed'})`,
        `$${Number(r.finalAmount).toFixed(2)}`,
        `$${Number(r.commission?.amount || 0).toFixed(2)}`,
        r.commission?.status || 'PENDING',
        new Date(r.createdAt).toLocaleString(),
      ]);

      if (format === 'csv') return { mimeType: 'text/csv', fileContent: this.exportService.convertToCSV(headers, rows), extension: 'csv' };
      if (format === 'excel') return { mimeType: 'application/vnd.ms-excel', fileContent: this.exportService.convertToExcel(title, headers, rows), extension: 'xls' };
      const pdfBuffer = await this.exportService.generatePDF(title, headers, rows);
      return { mimeType: 'application/pdf', fileContent: pdfBuffer, extension: 'pdf' };
    }

    if (type === 'b2b') {
      const report = await this.getB2BReport({ ...query, page: undefined, limit: undefined });
      const headers = [
        'Agent Company Name',
        'Booking Ref',
        'Gross Amount',
        'Commission Earned',
        'Settlement Status',
        'Calculated Date',
      ];
      const rows = report.data.map((c: any) => [
        c.agent?.companyName || '',
        c.booking?.bookingNumber || '',
        `$${Number(c.booking?.price?.grandTotal || 0).toFixed(2)}`,
        `$${Number(c.amount).toFixed(2)} (${c.rate}%)`,
        c.status,
        new Date(c.createdAt).toLocaleString(),
      ]);

      if (format === 'csv') return { mimeType: 'text/csv', fileContent: this.exportService.convertToCSV(headers, rows), extension: 'csv' };
      if (format === 'excel') return { mimeType: 'application/vnd.ms-excel', fileContent: this.exportService.convertToExcel(title, headers, rows), extension: 'xls' };
      const pdfBuffer = await this.exportService.generatePDF(title, headers, rows);
      return { mimeType: 'application/pdf', fileContent: pdfBuffer, extension: 'pdf' };
    }

    throw new Error('Invalid export report type requested');
  }
}
