import {
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import sendMailer from '../../helpers/sendMailer';
import { Coupon, CouponDocument } from '../coupon/entities/coupon.entity';
import { Payment, PaymentDocument } from '../payment/entities/payment.entity';
import {
  formatDateKey,
  currentLocalMinutes,
  isDateKeyBeyondAdvanceWindow,
  isDateKeyPast,
  isSlotTimeInPast,
  parseSlotStartMinutes,
  parseDateKey,
  todayDateKey,
} from '../slot/helpers/date.helper';
import { SlotService } from '../slot/slot.service';
import {
  ConfirmBookingDto,
  CreateBookingDto,
  VerifyBookingOtpDto,
} from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { Booking, BookingDocument } from './entities/booking.entity';

const OTP_EXPIRY_MINUTES = 10;
const DUPLICATE_KEY_ERROR_CODE = 11000;

@Injectable()
export class BookingService implements OnModuleInit {
  constructor(
    @InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
    @InjectModel(Coupon.name) private couponModel: Model<CouponDocument>,
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
    private readonly slotService: SlotService,
  ) {}

  async onModuleInit() {
    await this.bookingModel.updateMany(
      { isBooked: true, capacityPosition: { $exists: false } },
      { $set: { capacityPosition: 1 } },
    );

    // Older cancellation logic marked the booking as failed even though its
    // linked payment was correctly marked cancelled. Repair those records so
    // the dashboard shows the actual booking outcome.
    const cancelledBookingIds = (
      await this.paymentModel.distinct('bookingId', { status: 'cancelled' })
    ).filter(
      (bookingId): bookingId is string =>
        typeof bookingId === 'string' && Types.ObjectId.isValid(bookingId),
    );
    if (cancelledBookingIds.length) {
      await this.bookingModel.updateMany(
        {
          _id: { $in: cancelledBookingIds },
          paymentStatus: 'failed',
        },
        { $set: { paymentStatus: 'cancelled' } },
      );
    }

    const bookingsWithoutSlotOrder = await this.bookingModel
      .find({ slotStartMinutes: { $exists: false } })
      .select('_id slotTime')
      .lean();
    if (bookingsWithoutSlotOrder.length) {
      await this.bookingModel.bulkWrite(
        bookingsWithoutSlotOrder.map((booking) => ({
          updateOne: {
            filter: { _id: booking._id },
            update: {
              $set: {
                slotStartMinutes: parseSlotStartMinutes(booking.slotTime),
              },
            },
          },
        })),
      );
    }

    const bookingsWithoutConfirmationTime = (await this.bookingModel
      .find({
        paymentStatus: { $in: ['completed', 'cancelled'] },
        confirmedAt: { $exists: false },
      })
      .select('_id updatedAt')
      .lean()) as unknown as Array<{
      _id: Types.ObjectId;
      updatedAt: Date;
    }>;
    if (bookingsWithoutConfirmationTime.length) {
      const bookingIds = bookingsWithoutConfirmationTime.map((booking) =>
        booking._id.toString(),
      );
      const payments = (await this.paymentModel
        .find({ bookingId: { $in: bookingIds } })
        .select('bookingId createdAt')
        .sort({ createdAt: 1 })
        .lean()) as unknown as Array<{
        bookingId: string;
        createdAt: Date;
      }>;
      const confirmationByBooking = new Map<string, Date>();
      payments.forEach((payment) => {
        if (!confirmationByBooking.has(payment.bookingId)) {
          confirmationByBooking.set(payment.bookingId, payment.createdAt);
        }
      });
      await this.bookingModel.bulkWrite(
        bookingsWithoutConfirmationTime.map((booking) => ({
          updateOne: {
            filter: { _id: booking._id },
            update: {
              $set: {
                confirmedAt:
                  confirmationByBooking.get(booking._id.toString()) ??
                  booking.updatedAt,
              },
            },
          },
        })),
      );
    }

    const legacyIndex = (await this.bookingModel.collection.indexes()).find(
      (index) =>
        index.unique === true &&
        Object.keys(index.key).length === 2 &&
        index.key.date === 1 &&
        index.key.slotTime === 1,
    );
    if (legacyIndex?.name) {
      try {
        await this.bookingModel.collection.dropIndex(legacyIndex.name);
      } catch (error: unknown) {
        if ((error as { code?: number }).code !== 27) throw error;
      }
    }

    const legacyCustomerIndex = (
      await this.bookingModel.collection.indexes()
    ).find(
      (index) =>
        index.unique === true &&
        !index.partialFilterExpression &&
        Object.keys(index.key).length === 3 &&
        index.key.date === 1 &&
        index.key.slotTime === 1 &&
        index.key.email === 1,
    );
    if (legacyCustomerIndex?.name) {
      try {
        await this.bookingModel.collection.dropIndex(legacyCustomerIndex.name);
      } catch (error: unknown) {
        if ((error as { code?: number }).code !== 27) throw error;
      }
    }

    await this.bookingModel.collection.createIndex(
      { date: 1, slotTime: 1, email: 1 },
      {
        unique: true,
        partialFilterExpression: { isBooked: false },
        name: 'date_1_slotTime_1_email_1_pending',
      },
    );

    await this.bookingModel.collection.createIndex(
      { date: 1, slotTime: 1, capacityPosition: 1 },
      {
        unique: true,
        partialFilterExpression: { isBooked: true },
        name: 'date_1_slotTime_1_capacityPosition_1',
      },
    );
  }

  private generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private async assertBookable(dateKey: string, slotTime: string) {
    if (isDateKeyPast(dateKey)) {
      throw new HttpException(
        'This date has already passed',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (isDateKeyBeyondAdvanceWindow(dateKey)) {
      throw new HttpException(
        'This date is too far in advance to book',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (isSlotTimeInPast(dateKey, slotTime)) {
      throw new HttpException(
        'This time slot has already passed',
        HttpStatus.BAD_REQUEST,
      );
    }

    const slot = await this.slotService.resolveSlotForBooking(
      dateKey,
      slotTime,
    );
    if (!slot) {
      throw new HttpException('Slot is not available', HttpStatus.BAD_REQUEST);
    }

    const { date } = parseDateKey(dateKey);
    const activeBookings = await this.bookingModel.countDocuments({
      date,
      slotTime,
      isBooked: true,
    });
    if (activeBookings >= (slot.capacity ?? 1)) {
      throw new HttpException('Slot is not available', HttpStatus.BAD_REQUEST);
    }

    return slot;
  }

  async sendOtp(createBookingDto: CreateBookingDto) {
    const { date: dateKey, slotTime, ...customer } = createBookingDto;
    const slot = await this.assertBookable(dateKey, slotTime);
    const { date } = parseDateKey(dateKey);

    const otp = this.generateOtp();
    const otpExpiry = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const booking = await this.bookingModel.findOneAndUpdate(
      { date, slotTime, email: customer.email, isBooked: { $ne: true } },
      {
        $set: {
          date,
          slotTime,
          slotStartMinutes: parseSlotStartMinutes(slotTime),
          durationMinutes: slot.durationMinutes,
          basePrice: slot.basePrice,
          user: slot.user,
          ...customer,
          otp,
          otpExpiry,
          isVerified: false,
          isBooked: false,
          paymentStatus: 'pending',
        },
        $unset: {
          capacityPosition: 1,
          paymentAmount: 1,
          transactionId: 1,
          confirmedAt: 1,
          paymentMethod: 1,
          senderMobile: 1,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    const html = `
    <div style="font-family: Arial; text-align: center;">
      <h2 style="color:#4f46e5;">Booking OTP Verification</h2>
      <p>Your OTP code is:</p>
      <h1 style="letter-spacing:4px;">${otp}</h1>
      <p>This code will expire in ${OTP_EXPIRY_MINUTES} minutes.</p>
    </div>
  `;

    await sendMailer(customer.email, 'Booking OTP Verification', html);

    return { bookingId: booking._id };
  }

  async resetOtp(bookingId: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    booking.otp = undefined;
    booking.otpExpiry = undefined;
    await booking.save();
    const otp = this.generateOtp();
    const otpExpiry = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    booking.otp = otp;
    booking.otpExpiry = otpExpiry;
    await booking.save();
    const html = `
    <div style="font-family: Arial; text-align: center;">
      <h2 style="color:#4f46e5;">Booking OTP Reset</h2>
      <p>Your OTP has been reset. Please use the new OTP to verify your booking.</p>
      <h1 style="letter-spacing:4px;">${otp}</h1>
      <p>This code will expire in ${OTP_EXPIRY_MINUTES} minutes.</p>
    </div>
  `;
    await sendMailer(booking.email, 'Booking OTP Reset', html);

    return booking;
  }

  async verifyOtp(bookingId: string, verifyBookingOtpDto: VerifyBookingOtpDto) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    if (booking.isVerified) {
      throw new HttpException('OTP already verified', HttpStatus.BAD_REQUEST);
    }
    if (!booking.otp || booking.otp !== verifyBookingOtpDto.otp) {
      throw new HttpException('Invalid OTP', HttpStatus.BAD_REQUEST);
    }
    if (!booking.otpExpiry || booking.otpExpiry < new Date()) {
      throw new HttpException('OTP expired', HttpStatus.BAD_REQUEST);
    }

    booking.isVerified = true;
    booking.otp = undefined;
    booking.otpExpiry = undefined;
    await booking.save();

    return booking;
  }

  async confirmBooking(
    bookingId: string,
    confirmBookingDto: ConfirmBookingDto,
  ) {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('user', 'fullName address city country');
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    if (!booking.isVerified) {
      throw new HttpException(
        'Please verify OTP before confirming booking',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (booking.paymentStatus === 'completed') {
      throw new HttpException(
        'Payment already confirmed for this booking',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Locks the slot immediately — no admin approval needed. An admin can still
    // reverse this via cancelPayment if the transaction turns out to be invalid.
    const slot = await this.assertBookable(
      formatDateKey(booking.date),
      booking.slotTime,
    );
    const paymentSummary = await this.toPaymentSummary(
      confirmBookingDto.paymentAmount,
      booking.basePrice,
      booking.couponCode,
    );
    if (confirmBookingDto.paymentAmount > paymentSummary.totalAmount) {
      throw new HttpException(
        'Payment amount cannot exceed the final slot price',
        HttpStatus.BAD_REQUEST,
      );
    }
    let confirmedBooking: BookingDocument | null = null;

    for (let position = 1; position <= (slot.capacity ?? 1); position += 1) {
      try {
        confirmedBooking = await this.bookingModel
          .findOneAndUpdate(
            { _id: booking._id, isBooked: { $ne: true } },
            {
              $set: {
                paymentAmount: confirmBookingDto.paymentAmount,
                totalAmount: paymentSummary.totalAmount,
                discountAmount: paymentSummary.discountAmount,
                transactionId: confirmBookingDto.transactionId,
                paymentMethod: confirmBookingDto.paymentMethod,
                senderMobile: confirmBookingDto.senderMobile,
                confirmedAt: new Date(),
                paymentStatus: 'completed',
                isBooked: true,
                capacityPosition: position,
              },
            },
            { new: true, runValidators: true },
          )
          .populate('user', 'fullName address city country');
        if (confirmedBooking) break;
      } catch (err: unknown) {
        if ((err as { code?: number }).code !== DUPLICATE_KEY_ERROR_CODE) {
          throw err;
        }
      }
    }

    if (!confirmedBooking) {
      const latest = await this.bookingModel.findById(booking._id);
      if (latest?.paymentStatus === 'completed') {
        throw new HttpException(
          'Payment already confirmed for this booking',
          HttpStatus.BAD_REQUEST,
        );
      }
      throw new HttpException(
        'This slot was just fully booked',
        HttpStatus.CONFLICT,
      );
    }

    const completedBooking = confirmedBooking;

    await this.paymentModel.create({
      useremail: completedBooking.email,
      bookingId,
      transactionId: confirmBookingDto.transactionId,
      amount: confirmBookingDto.paymentAmount,
      paymentMethod: confirmBookingDto.paymentMethod,
      senderMobile: confirmBookingDto.senderMobile,
      paymentType: 'booking',
      status: 'completed',
    });

    await sendMailer(
      completedBooking.email,
      'Payment Confirmed - Booking Successful',
      this.buildPaymentEmail({
        title: 'Payment Confirmed',
        accentColor: '#16a34a',
        message:
          'Great news! Your payment has been confirmed and your slot is booked.',
        booking: completedBooking,
        paymentSummary,
      }),
    );

    return this.withPaymentSummary(completedBooking);
  }

  async getAllBookings(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const { searchTerm, ...filterData } = params;
    const searchConditions: Record<string, unknown>[] = searchTerm
      ? ['fullName', 'mobileNumber', 'email', 'transactionId'].map((field) => ({
          [field]: { $regex: searchTerm, $options: 'i' },
        }))
      : [];
    if (searchTerm && Types.ObjectId.isValid(searchTerm)) {
      searchConditions.push({ _id: new Types.ObjectId(searchTerm) });
    }
    const extraAndConditions: Record<string, unknown>[] = [];
    if (searchConditions.length) {
      extraAndConditions.push({ $or: searchConditions });
    }
    if (sortBy === 'confirmedAt') {
      extraAndConditions.push({ confirmedAt: { $type: 'date' } });
    }
    const extraConditions = extraAndConditions.length
      ? { $and: extraAndConditions }
      : {};
    const whenCondition = buildWhereConditions(filterData, [], extraConditions);
    const sortCondition: Record<string, typeof sortOrder> =
      sortBy === 'bookingDateTime' || sortBy === 'upcomingDateTime'
        ? { date: sortOrder, slotStartMinutes: sortOrder, createdAt: sortOrder }
        : sortBy === 'confirmedAt'
          ? { confirmedAt: sortOrder, createdAt: sortOrder }
          : { [sortBy]: sortOrder };
    let total: number;
    let bookings: BookingDocument[];
    // A direct search must cover the complete booking history. The upcoming
    // restriction applies only while browsing without a search term.
    if (sortBy === 'upcomingDateTime' && !searchTerm) {
      const { date: today } = parseDateKey(todayDateKey());
      const localMinutes = currentLocalMinutes();
      const futureClause = {
        $or: [
          { date: { $gt: today } },
          { date: today, slotStartMinutes: { $gt: localMinutes } },
        ],
      };
      const futureCondition = { $and: [whenCondition, futureClause] };
      [total, bookings] = await Promise.all([
        this.bookingModel.countDocuments(futureCondition),
        this.bookingModel
          .find(futureCondition)
          .sort({ date: 1, slotStartMinutes: 1, createdAt: 1 })
          .skip(skip)
          .limit(limit),
      ]);
    } else {
      [total, bookings] = await Promise.all([
        this.bookingModel.countDocuments(whenCondition),
        this.bookingModel
          .find(whenCondition)
          .sort(sortCondition)
          .skip(skip)
          .limit(limit),
      ]);
    }
    const couponCodes = [
      ...new Set(
        bookings
          .map((booking) => booking.couponCode)
          .filter((code): code is string => Boolean(code)),
      ),
    ];
    const bookingIds = bookings.map((booking) => booking._id.toString());
    const [rawCoupons, rawLatestPayments] = await Promise.all([
      couponCodes.length
        ? this.couponModel
            .find({ couponCode: { $in: couponCodes } })
            .select('couponCode type value')
            .lean()
        : [],
      bookingIds.length
        ? this.paymentModel.aggregate<{
            _id: string;
            paymentId: Types.ObjectId;
          }>([
            { $match: { bookingId: { $in: bookingIds } } },
            { $sort: { createdAt: -1 } },
            { $group: { _id: '$bookingId', paymentId: { $first: '$_id' } } },
          ])
        : [],
    ]);
    const coupons = rawCoupons as Array<
      Pick<Coupon, 'couponCode' | 'type' | 'value'>
    >;
    const latestPayments = rawLatestPayments as Array<{
      _id: string;
      paymentId: Types.ObjectId;
    }>;
    const couponByCode = new Map<
      string,
      Pick<Coupon, 'couponCode' | 'type' | 'value'>
    >(
      coupons.map(
        (coupon): [string, Pick<Coupon, 'couponCode' | 'type' | 'value'>] => [
          coupon.couponCode,
          coupon,
        ],
      ),
    );
    const paymentByBookingId = new Map<string, string>(
      latestPayments.map((payment): [string, string] => [
        payment._id,
        payment.paymentId.toString(),
      ]),
    );
    const data = bookings.map((booking) => {
      const summary = this.buildPaymentSummary(
        booking.paymentAmount,
        booking.basePrice,
        booking.couponCode
          ? (couponByCode.get(booking.couponCode) ?? null)
          : null,
      );
      return {
        ...booking.toObject(),
        ...this.withStoredTotals(booking, summary),
        paymentId: paymentByBookingId.get(booking._id.toString()) ?? null,
      };
    });
    return {
      data,
      meta: { total, page, limit },
    };
  }

  async getBookingById(bookingId: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return this.withPaymentSummary(booking);
  }

  async updateBooking(bookingId: string, updateBookingDto: UpdateBookingDto) {
    const booking = await this.bookingModel.findByIdAndUpdate(
      bookingId,
      updateBookingDto,
      { new: true },
    );
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return this.withPaymentSummary(booking);
  }

  async deleteBooking(bookingId: string) {
    const booking = await this.bookingModel.findByIdAndDelete(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return booking;
  }

  async cancelPayment(bookingId: string) {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('user', 'fullName address city country');
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }

    booking.paymentStatus = 'cancelled';
    booking.isBooked = false;
    booking.capacityPosition = undefined;
    await booking.save();

    const paymentSummary = await this.toPaymentSummary(
      booking.paymentAmount,
      booking.basePrice,
      booking.couponCode,
    );

    await this.paymentModel.findOneAndUpdate(
      { bookingId, transactionId: booking.transactionId },
      { status: 'cancelled' },
      { upsert: true },
    );

    await sendMailer(
      booking.email,
      'Payment Cancelled - Booking Not Confirmed',
      this.buildPaymentEmail({
        title: 'Payment Cancelled',
        accentColor: '#dc2626',
        message:
          'Your payment could not be completed, so this booking has been cancelled and the slot has been released.',
        booking,
        paymentSummary,
      }),
    );

    return this.withPaymentSummary(booking);
  }

  private calculateDiscountAmount(
    amount: number,
    coupon: Pick<Coupon, 'type' | 'value'> | null,
  ) {
    if (!coupon) {
      return 0;
    }

    if (coupon.type === 'fixed') {
      return Math.min(Math.max(coupon.value ?? 0, 0), amount);
    }

    if (coupon.type === 'percentage') {
      return Math.min(
        Math.max((amount * (coupon.value ?? 0)) / 100, 0),
        amount,
      );
    }

    return 0;
  }

  private async toPaymentSummary(
    paidAmount: number | undefined,
    totalAmount: number | undefined,
    couponCode?: string,
  ) {
    let appliedCoupon: CouponDocument | null = null;

    if (couponCode) {
      appliedCoupon = await this.couponModel.findOne({ couponCode });
    }

    return this.buildPaymentSummary(paidAmount, totalAmount, appliedCoupon);
  }

  private buildPaymentSummary(
    paidAmount: number | undefined,
    totalAmount: number | undefined,
    appliedCoupon: Pick<Coupon, 'couponCode' | 'type' | 'value'> | null,
  ) {
    const baseAmount = totalAmount ?? 0;
    const discountAmount = this.calculateDiscountAmount(
      baseAmount,
      appliedCoupon,
    );
    const total = Math.max(baseAmount - discountAmount, 0);
    const paid = paidAmount ?? 0;
    const due = Math.max(total - paid, 0);

    return {
      baseAmount,
      discountAmount,
      totalAmount: total,
      paidAmount: paid,
      dueAmount: due,
      isFullyPaid: due <= 0,
      coupon: appliedCoupon
        ? {
            couponCode: appliedCoupon.couponCode,
            type: appliedCoupon.type,
            value: appliedCoupon.value,
          }
        : null,
    };
  }

  private async withPaymentSummary(booking: BookingDocument) {
    const [paymentSummary, payment] = await Promise.all([
      this.toPaymentSummary(
        booking.paymentAmount,
        booking.basePrice,
        booking.couponCode,
      ),
      this.paymentModel
        .findOne({ bookingId: booking._id.toString() })
        .sort({ createdAt: -1 })
        .select('_id'),
    ]);

    return {
      ...booking.toObject(),
      ...this.withStoredTotals(booking, paymentSummary),
      paymentId: payment?._id.toString() ?? null,
    };
  }

  private withStoredTotals(
    booking: Pick<Booking, 'totalAmount' | 'discountAmount' | 'paymentAmount'>,
    summary: ReturnType<BookingService['buildPaymentSummary']>,
  ) {
    if (booking.totalAmount === undefined || booking.totalAmount === null) {
      return summary;
    }
    const totalAmount = Math.max(Number(booking.totalAmount) || 0, 0);
    const paidAmount = Math.max(Number(booking.paymentAmount) || 0, 0);
    const dueAmount = Math.max(totalAmount - paidAmount, 0);
    return {
      ...summary,
      discountAmount: booking.discountAmount ?? summary.discountAmount,
      totalAmount,
      paidAmount,
      dueAmount,
      isFullyPaid: dueAmount <= 0,
    };
  }

  private buildPaymentEmail(params: {
    title: string;
    accentColor: string;
    message: string;
    booking: BookingDocument;
    paymentSummary: Awaited<ReturnType<BookingService['toPaymentSummary']>>;
  }) {
    const { title, accentColor, message, booking, paymentSummary } = params;

    const slotDate = new Date(booking.date).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const owner = booking.user as unknown as { address?: string } | undefined;
    const location = owner?.address || 'Not specified';

    const { totalAmount, paidAmount, dueAmount, discountAmount } =
      paymentSummary;

    return `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
      <div style="background:${accentColor}; padding: 20px; text-align:center;">
        <h2 style="color:#ffffff; margin:0;">${title}</h2>
      </div>
      <div style="padding: 24px; color:#111827;">
        <p>Hi ${booking.fullName},</p>
        <p>${message}</p>
        <table style="width:100%; border-collapse: collapse; margin-top: 16px;">
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Booking ID</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">${booking._id.toString()}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Total Amount</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">৳${totalAmount}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Discount</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">৳${discountAmount}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Paid Amount</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">৳${paidAmount}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Due Amount</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold; color:${dueAmount > 0 ? '#dc2626' : '#16a34a'};">৳${dueAmount}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Slot Date</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">${slotDate}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Slot Time</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">${booking.slotTime}</td>
          </tr>
          <tr>
            <td style="padding:8px 0; color:#6b7280;">Location</td>
            <td style="padding:8px 0; text-align:right; font-weight:bold;">${location}</td>
          </tr>
        </table>
      </div>
    </div>
  `;
  }
}
