import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import {
  localNow,
  parseDateKey,
  parseSlotStartMinutes,
  todayDateKey,
} from '../slot/helpers/date.helper';
import { SlotService } from '../slot/slot.service';
import { User, UserDocument } from '../user/entities/user.entity';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface MonthlyBookingRevenue {
  month: string;
  bookings: number;
  revenue: number;
}

export type OverviewPeriod = 'today' | 'week' | 'month' | 'year' | 'all';
const ANALYTICS_CACHE_MS = 30_000;

@Injectable()
export class DashboardService {
  private readonly monthlyRevenueCache = new Map<
    number,
    { expiresAt: number; request: Promise<MonthlyBookingRevenue[]> }
  >();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly slotService: SlotService,
  ) {}

  // Calendar-aligned range (Bangladesh local time) for the requested period.
  // Returns null for 'all', meaning "no date filter" (all-time).
  private getPeriodDateRange(
    period: OverviewPeriod,
  ): { start: Date; end: Date } | null {
    if (period === 'all') return null;

    const now = localNow();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const d = now.getUTCDate();

    if (period === 'today') {
      const start = new Date(Date.UTC(y, m, d));
      return { start, end: start };
    }

    if (period === 'week') {
      const weekday = now.getUTCDay(); // 0 = Sunday
      const start = new Date(Date.UTC(y, m, d - weekday));
      const end = new Date(Date.UTC(y, m, d - weekday + 6));
      return { start, end };
    }

    if (period === 'month') {
      const start = new Date(Date.UTC(y, m, 1));
      const end = new Date(Date.UTC(y, m + 1, 0));
      return { start, end };
    }

    // year
    const start = new Date(Date.UTC(y, 0, 1));
    const end = new Date(Date.UTC(y, 11, 31));
    return { start, end };
  }

  async dashboardOverView(period: OverviewPeriod = 'all') {
    const { date: todayDate } = parseDateKey(todayDateKey());
    const range = this.getPeriodDateRange(period);
    const dateFilter = range
      ? { date: { $gte: range.start, $lte: range.end } }
      : {};

    const [
      totalBooking,
      todayBooking,
      pendingPayment,
      confirmedPayment,
      activeUsers,
      revenueResult,
    ] = await Promise.all([
      this.bookingModel.countDocuments(dateFilter),
      this.bookingModel.countDocuments({ date: todayDate, isBooked: true }),
      this.bookingModel.countDocuments({
        ...dateFilter,
        paymentStatus: 'pending',
      }),
      this.bookingModel.countDocuments({
        ...dateFilter,
        paymentStatus: 'completed',
      }),
      this.userModel.countDocuments({ status: 'active' }),
      this.bookingModel.aggregate([
        { $match: { ...dateFilter, paymentStatus: 'completed' } },
        { $group: { _id: null, total: { $sum: '$paymentAmount' } } },
      ]),
    ]);

    return {
      period,
      totalBooking,
      todayBooking,
      pendingPayment,
      confirmedPayment,
      activeUsers,
      totalRevenue: revenueResult[0]?.total || 0,
    };
  }

  // Shared by bookingsRevenueTrend (line chart) and monthlyPerformance (bar chart) —
  // both charts plot the same per-month bookings/revenue numbers.
  private async getMonthlyBookingRevenue(
    year: number,
    force = false,
  ): Promise<MonthlyBookingRevenue[]> {
    const cached = this.monthlyRevenueCache.get(year);
    if (!force && cached && cached.expiresAt > Date.now())
      return cached.request;

    const request = this.queryMonthlyBookingRevenue(year).catch((error) => {
      this.monthlyRevenueCache.delete(year);
      throw error;
    });
    this.monthlyRevenueCache.set(year, {
      expiresAt: Date.now() + ANALYTICS_CACHE_MS,
      request,
    });
    return request;
  }

  private async queryMonthlyBookingRevenue(
    year: number,
  ): Promise<MonthlyBookingRevenue[]> {
    const result = await this.bookingModel.aggregate([
      {
        $match: {
          paymentStatus: 'completed',
          date: {
            $gte: new Date(`${year}-01-01`),
            $lte: new Date(`${year}-12-31T23:59:59`),
          },
        },
      },
      {
        $group: {
          _id: { month: { $month: '$date' } },
          bookings: { $sum: 1 },
          revenue: { $sum: '$paymentAmount' },
        },
      },
      { $sort: { '_id.month': 1 } },
    ]);

    return MONTH_LABELS.map((month, i) => {
      const found = result.find((r) => r._id.month === i + 1);
      return {
        month,
        bookings: found?.bookings ?? 0,
        revenue: found ? Number(Number(found.revenue).toFixed(2)) : 0,
      };
    });
  }

  async bookingsRevenueTrend(year?: number) {
    const targetYear = year ?? new Date().getFullYear();
    const chartData = await this.getMonthlyBookingRevenue(targetYear);

    const summary = chartData.reduce(
      (acc, d) => ({
        totalBookings: acc.totalBookings + d.bookings,
        totalRevenue: Number((acc.totalRevenue + d.revenue).toFixed(2)),
      }),
      { totalBookings: 0, totalRevenue: 0 },
    );

    return { year: targetYear, summary, chartData };
  }

  async slotDistribution() {
    const bookings = await this.bookingModel.aggregate<{
      _id: string;
      count: number;
    }>([
      { $match: { isBooked: true } },
      { $group: { _id: '$slotTime', count: { $sum: 1 } } },
    ]);

    let morning = 0;
    let evening = 0;
    let night = 0;

    for (const booking of bookings) {
      const startMinutes = parseSlotStartMinutes(booking._id);
      if (startMinutes < 6 * 60 || startMinutes >= 21 * 60) {
        night += booking.count;
      } else if (startMinutes < 12 * 60) {
        morning += booking.count;
      } else {
        evening += booking.count;
      }
    }

    const { availableSlots } =
      await this.slotService.getAvailability(todayDateKey());

    return { morning, evening, night, available: availableSlots };
  }

  async monthlyPerformance(year?: number) {
    const targetYear = year ?? new Date().getFullYear();
    const currentMonthLabel =
      targetYear === new Date().getFullYear()
        ? MONTH_LABELS[new Date().getMonth()]
        : null;

    const chartData = (await this.getMonthlyBookingRevenue(targetYear)).map(
      (d) => ({ ...d, isCurrentMonth: d.month === currentMonthLabel }),
    );

    return { year: targetYear, chartData };
  }

  async dashboardSummary(
    period: OverviewPeriod = 'all',
    year = new Date().getFullYear(),
    force = false,
  ) {
    const [overview, chartData, distribution] = await Promise.all([
      this.dashboardOverView(period),
      this.getMonthlyBookingRevenue(year, force),
      this.slotDistribution(),
    ]);
    const summary = chartData.reduce(
      (acc, item) => ({
        totalBookings: acc.totalBookings + item.bookings,
        totalRevenue: Number((acc.totalRevenue + item.revenue).toFixed(2)),
      }),
      { totalBookings: 0, totalRevenue: 0 },
    );
    const currentMonthLabel =
      year === new Date().getFullYear()
        ? MONTH_LABELS[new Date().getMonth()]
        : null;

    return {
      overview,
      trend: { year, summary, chartData },
      distribution,
      performance: {
        year,
        chartData: chartData.map((item) => ({
          ...item,
          isCurrentMonth: item.month === currentMonthLabel,
        })),
      },
    };
  }
}
