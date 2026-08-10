import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import { Coupon, CouponDocument } from '../coupon/entities/coupon.entity';
import {
  currentLocalMinutes,
  formatDateKey,
  localNow,
  parseSlotStartMinutes,
  todayDateKey,
} from '../slot/helpers/date.helper';
import { SlotService } from '../slot/slot.service';
import { calculateBookingFinancials } from './dashboard.calculations';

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

type FinancialBooking = Pick<
  Booking,
  | 'date'
  | 'slotTime'
  | 'durationMinutes'
  | 'basePrice'
  | 'paymentAmount'
  | 'totalAmount'
  | 'discountAmount'
  | 'couponCode'
>;

type CouponValue = Pick<Coupon, 'type' | 'value'>;

export interface DashboardPoint {
  label: string;
  bookings: number;
  earnedRevenue: number;
  collectedRevenue: number;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
    private readonly slotService: SlotService,
  ) {}

  private getPeriodDateRange(
    period: OverviewPeriod,
    year: number,
    month: number,
  ) {
    if (period === 'all') return null;
    const now = localNow();
    const y =
      period === 'year' || period === 'month' ? year : now.getUTCFullYear();
    const m = period === 'month' ? month - 1 : now.getUTCMonth();
    const d = now.getUTCDate();

    if (period === 'today') {
      const start = new Date(Date.UTC(y, m, d));
      return { start, end: start };
    }
    if (period === 'week') {
      const weekday = now.getUTCDay();
      return {
        start: new Date(Date.UTC(y, m, d - weekday)),
        end: new Date(Date.UTC(y, m, d - weekday + 6)),
      };
    }
    if (period === 'month') {
      return {
        start: new Date(Date.UTC(y, m, 1)),
        end: new Date(Date.UTC(y, m + 1, 0)),
      };
    }
    return {
      start: new Date(Date.UTC(y, 0, 1)),
      end: new Date(Date.UTC(y, 11, 31)),
    };
  }

  private async getConfirmedBookings(
    period: OverviewPeriod,
    year: number,
    month: number,
  ) {
    const range = this.getPeriodDateRange(period, year, month);
    return this.bookingModel
      .find({
        isBooked: true,
        paymentStatus: 'completed',
        ...(range ? { date: { $gte: range.start, $lte: range.end } } : {}),
      })
      .select(
        'date slotTime durationMinutes basePrice paymentAmount totalAmount discountAmount couponCode',
      )
      .sort({ date: 1, slotTime: 1 })
      .lean<FinancialBooking[]>();
  }

  private async getCouponMap(bookings: FinancialBooking[]) {
    const codes = [
      ...new Set(bookings.map((item) => item.couponCode).filter(Boolean)),
    ] as string[];
    if (!codes.length) return new Map<string, CouponValue>();
    const coupons = await this.couponModel
      .find({ couponCode: { $in: codes } })
      .select('couponCode type value')
      .lean();
    return new Map(coupons.map((coupon) => [coupon.couponCode, coupon]));
  }

  private payableTotal(
    booking: FinancialBooking,
    coupons: Map<string, CouponValue>,
  ) {
    if (booking.totalAmount !== undefined && booking.totalAmount !== null) {
      return Math.max(Number(booking.totalAmount) || 0, 0);
    }
    const base = Math.max(Number(booking.basePrice) || 0, 0);
    const coupon = booking.couponCode
      ? coupons.get(booking.couponCode)
      : undefined;
    if (!coupon) return base;
    const discount =
      coupon.type === 'percentage'
        ? (base * Math.min(Math.max(Number(coupon.value) || 0, 0), 100)) / 100
        : Math.max(Number(coupon.value) || 0, 0);
    return Math.max(base - discount, 0);
  }

  private hasSlotEnded(booking: FinancialBooking) {
    const key = formatDateKey(booking.date);
    const today = todayDateKey();
    if (key < today) return true;
    if (key > today) return false;
    const endMinutes =
      parseSlotStartMinutes(booking.slotTime) + (booking.durationMinutes ?? 90);
    return endMinutes <= currentLocalMinutes();
  }

  private pointKey(booking: FinancialBooking, period: OverviewPeriod) {
    const date = booking.date;
    if (period === 'today')
      return booking.slotTime.split('-')[0]?.trim() || booking.slotTime;
    if (period === 'year') return MONTH_LABELS[date.getUTCMonth()];
    if (period === 'all') return String(date.getUTCFullYear());
    return date.toLocaleDateString('en-BD', {
      timeZone: 'UTC',
      month: 'short',
      day: 'numeric',
      ...(period === 'week' ? { weekday: 'short' as const } : {}),
    });
  }

  private makeSeries(
    bookings: FinancialBooking[],
    coupons: Map<string, CouponValue>,
    period: OverviewPeriod,
  ): DashboardPoint[] {
    const points = new Map<string, DashboardPoint>();
    for (const booking of bookings) {
      const label = this.pointKey(booking, period);
      const point = points.get(label) ?? {
        label,
        bookings: 0,
        earnedRevenue: 0,
        collectedRevenue: 0,
      };
      const total = this.payableTotal(booking, coupons);
      const paid = Math.max(Number(booking.paymentAmount) || 0, 0);
      const financials = calculateBookingFinancials(
        total,
        paid,
        this.hasSlotEnded(booking),
      );
      point.bookings += 1;
      point.collectedRevenue += financials.collectedRevenue;
      point.earnedRevenue += financials.earnedRevenue;
      points.set(label, point);
    }
    return [...points.values()].map((point) => ({
      ...point,
      earnedRevenue: Number(point.earnedRevenue.toFixed(2)),
      collectedRevenue: Number(point.collectedRevenue.toFixed(2)),
    }));
  }

  private makeTimeDistribution(bookings: FinancialBooking[]) {
    const buckets = [
      { label: 'Morning', bookings: 0 },
      { label: 'Afternoon', bookings: 0 },
      { label: 'Evening', bookings: 0 },
      { label: 'Night', bookings: 0 },
    ];
    for (const booking of bookings) {
      const start = parseSlotStartMinutes(booking.slotTime);
      const index =
        start >= 5 * 60 && start < 12 * 60
          ? 0
          : start >= 12 * 60 && start < 17 * 60
            ? 1
            : start >= 17 * 60 && start < 21 * 60
              ? 2
              : 3;
      buckets[index].bookings += 1;
    }
    return buckets;
  }

  private async buildOverview(
    period: OverviewPeriod,
    year: number,
    month = localNow().getUTCMonth() + 1,
  ) {
    const bookings = await this.getConfirmedBookings(period, year, month);
    const coupons = await this.getCouponMap(bookings);
    let completedBookings = 0;
    let bookingValue = 0;
    let collectedRevenue = 0;
    let earnedRevenue = 0;
    let outstandingBalance = 0;

    for (const booking of bookings) {
      const total = this.payableTotal(booking, coupons);
      const paid = Math.max(Number(booking.paymentAmount) || 0, 0);
      const ended = this.hasSlotEnded(booking);
      const financials = calculateBookingFinancials(total, paid, ended);
      if (ended) completedBookings += 1;
      bookingValue += financials.bookingValue;
      collectedRevenue += financials.collectedRevenue;
      earnedRevenue += financials.earnedRevenue;
      outstandingBalance += financials.outstandingBalance;
    }

    return {
      overview: {
        period,
        totalBookings: bookings.length,
        completedBookings,
        upcomingBookings: bookings.length - completedBookings,
        bookingValue: Number(bookingValue.toFixed(2)),
        earnedRevenue: Number(earnedRevenue.toFixed(2)),
        collectedRevenue: Number(collectedRevenue.toFixed(2)),
        outstandingBalance: Number(outstandingBalance.toFixed(2)),
      },
      series: this.makeSeries(bookings, coupons, period),
      timeDistribution: this.makeTimeDistribution(bookings),
    };
  }

  async dashboardSummary(
    period: OverviewPeriod = 'month',
    year = localNow().getUTCFullYear(),
    _force = false,
    month = localNow().getUTCMonth() + 1,
  ) {
    void _force;
    const [{ overview, series, timeDistribution }, todayAvailability] =
      await Promise.all([
        this.buildOverview(period, year, month),
        this.slotService.getAvailability(todayDateKey()),
      ]);
    const todayBooked = todayAvailability.bookedBookings;
    const todayCapacity = todayAvailability.totalCapacity;
    return {
      overview,
      series,
      timeDistribution,
      today: {
        date: todayDateKey(),
        confirmedBookings: todayBooked,
        totalCapacity: todayCapacity,
        availableSpots: todayAvailability.availableSpots,
        occupancyRate: todayCapacity
          ? Number(((todayBooked / todayCapacity) * 100).toFixed(1))
          : 0,
      },
    };
  }

  // Compatibility endpoints retained for existing clients.
  async dashboardOverView(period: OverviewPeriod = 'month') {
    return (await this.buildOverview(period, localNow().getUTCFullYear()))
      .overview;
  }

  async bookingsRevenueTrend(year = localNow().getUTCFullYear()) {
    const { overview, series } = await this.buildOverview('year', year);
    return {
      year,
      summary: {
        totalBookings: overview.totalBookings,
        totalRevenue: overview.earnedRevenue,
      },
      chartData: series.map((point) => ({
        month: point.label,
        bookings: point.bookings,
        revenue: point.earnedRevenue,
      })),
    };
  }

  async monthlyPerformance(year = localNow().getUTCFullYear()) {
    const trend = await this.bookingsRevenueTrend(year);
    const currentMonth =
      year === localNow().getUTCFullYear()
        ? MONTH_LABELS[localNow().getUTCMonth()]
        : null;
    return {
      year,
      chartData: trend.chartData.map((point) => ({
        ...point,
        isCurrentMonth: point.month === currentMonth,
      })),
    };
  }

  async slotDistribution() {
    const availability = await this.slotService.getAvailability(todayDateKey());
    const buckets = { morning: 0, evening: 0, night: 0 };
    for (const slot of availability.slots) {
      const start = parseSlotStartMinutes(slot.slotTime);
      const bucket =
        start < 6 * 60 || start >= 21 * 60
          ? 'night'
          : start < 12 * 60
            ? 'morning'
            : 'evening';
      buckets[bucket] += slot.bookedCount;
    }
    return { ...buckets, available: availability.availableSpots };
  }
}
