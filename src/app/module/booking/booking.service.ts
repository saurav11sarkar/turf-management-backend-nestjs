import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import sendMailer from '../../helpers/sendMailer';
import { Coupon, CouponDocument } from '../coupon/entities/coupon.entity';
import { Payment, PaymentDocument } from '../payment/entities/payment.entity';
import {
  isDateKeyBeyondAdvanceWindow,
  isDateKeyPast,
  isSlotTimeInPast,
  parseDateKey,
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
export class BookingService {
  constructor(
    @InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
    @InjectModel(Coupon.name) private couponModel: Model<CouponDocument>,
    @InjectModel(Payment.name) private paymentModel: Model<PaymentDocument>,
    private readonly slotService: SlotService,
  ) {}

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
    const activeBooking = await this.bookingModel.findOne({
      date,
      slotTime,
      isBooked: true,
    });
    if (activeBooking) {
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
      { date, slotTime, email: customer.email },
      {
        date,
        slotTime,
        durationMinutes: slot.durationMinutes,
        basePrice: slot.basePrice,
        user: slot.user,
        ...customer,
        otp,
        otpExpiry,
        isVerified: false,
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
    booking.paymentAmount = confirmBookingDto.paymentAmount;
    booking.transactionId = confirmBookingDto.transactionId;
    booking.paymentStatus = 'completed';
    booking.isBooked = true;

    try {
      await booking.save();
    } catch (err: unknown) {
      if ((err as { code?: number }).code === DUPLICATE_KEY_ERROR_CODE) {
        throw new HttpException(
          'This slot was just booked by someone else',
          HttpStatus.CONFLICT,
        );
      }
      throw err;
    }

    await this.paymentModel.create({
      useremail: booking.email,
      bookingId,
      transactionId: confirmBookingDto.transactionId,
      amount: confirmBookingDto.paymentAmount,
      paymentType: 'booking',
      status: 'completed',
    });

    const paymentSummary = await this.toPaymentSummary(
      booking.paymentAmount,
      booking.basePrice,
      booking.couponCode,
    );

    await sendMailer(
      booking.email,
      'Payment Confirmed - Booking Successful',
      this.buildPaymentEmail({
        title: 'Payment Confirmed',
        accentColor: '#16a34a',
        message:
          'Great news! Your payment has been confirmed and your slot is booked.',
        booking,
        paymentSummary,
      }),
    );

    return this.withPaymentSummary(booking);
  }

  async getAllBookings(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whenCondition = buildWhereConditions(params, [
      'fullName',
      'mobileNumber',
      'email',
      'paymentStatus',
      'transactionId',
    ]);
    const [total, bookings] = await Promise.all([
      this.bookingModel.countDocuments(whenCondition),
      this.bookingModel
        .find(whenCondition)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit),
    ]);
    const data = await Promise.all(
      bookings.map((booking) => this.withPaymentSummary(booking)),
    );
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

    booking.paymentStatus = 'failed';
    booking.isBooked = false;
    await booking.save();

    const paymentSummary = await this.toPaymentSummary(
      booking.paymentAmount,
      booking.basePrice,
      booking.couponCode,
    );

    await this.paymentModel.findOneAndUpdate(
      { bookingId, transactionId: booking.transactionId },
      { paymentStatus: 'cancelled' },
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
    const baseAmount = totalAmount ?? 0;
    let appliedCoupon: CouponDocument | null = null;

    if (couponCode) {
      appliedCoupon = await this.couponModel.findOne({ couponCode });
    }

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
      ...paymentSummary,
      paymentId: payment?._id.toString() ?? null,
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

    const owner = booking.user as unknown as
      { address?: string; city?: string; country?: string } | undefined;
    const location =
      [owner?.address, owner?.city, owner?.country]
        .filter(Boolean)
        .join(', ') || 'Not specified';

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
