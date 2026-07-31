import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import {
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

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly slotService: SlotService,
  ) {}

  async dashboardOverView() {
    const { date: todayDate } = parseDateKey(todayDateKey());

    const [
      totalBooking,
      todayBooking,
      pendingPayment,
      confirmedPayment,
      activeUsers,
      revenueResult,
    ] = await Promise.all([
      this.bookingModel.countDocuments(),
      this.bookingModel.countDocuments({ date: todayDate, isBooked: true }),
      this.bookingModel.countDocuments({ paymentStatus: 'pending' }),
      this.bookingModel.countDocuments({ paymentStatus: 'completed' }),
      this.userModel.countDocuments({ status: 'active' }),
      this.bookingModel.aggregate([
        { $match: { paymentStatus: 'completed' } },
        { $group: { _id: null, total: { $sum: '$paymentAmount' } } },
      ]),
    ]);

    return {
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
    const bookings = await this.bookingModel
      .find({ isBooked: true })
      .select('slotTime')
      .lean();

    let morning = 0;
    let evening = 0;
    let night = 0;

    for (const booking of bookings) {
      const startMinutes = parseSlotStartMinutes(booking.slotTime);
      if (startMinutes < 6 * 60 || startMinutes >= 21 * 60) {
        night += 1;
      } else if (startMinutes < 12 * 60) {
        morning += 1;
      } else {
        evening += 1;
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
}
