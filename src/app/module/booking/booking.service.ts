import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import sendMailer from '../../helpers/sendMailer';
import { Coupon, CouponDocument } from '../coupon/entities/coupon.entity';
import { Slot, SlotDocument } from '../slot/entities/slot.entity';
import {
  ConfirmBookingDto,
  CreateBookingDto,
  VerifyBookingOtpDto,
} from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { Booking, BookingDocument } from './entities/booking.entity';

const OTP_EXPIRY_MINUTES = 10;

@Injectable()
export class BookingService {
  constructor(
    @InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
    @InjectModel(Slot.name) private slotModel: Model<SlotDocument>,
    @InjectModel(Coupon.name) private couponModel: Model<CouponDocument>,
  ) {}

  private generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async sendOtp(slotId: string, createBookingDto: CreateBookingDto) {
    const slot = await this.slotModel.findById(slotId);
    if (!slot) {
      throw new HttpException('Slot not found', HttpStatus.NOT_FOUND);
    }
    if (!slot.available || slot.isBooked) {
      throw new HttpException('Slot is not available', HttpStatus.BAD_REQUEST);
    }

    const otp = this.generateOtp();
    const otpExpiry = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    const booking = await this.bookingModel.findOneAndUpdate(
      { slot: slotId, email: createBookingDto.email },
      {
        slot: slotId,
        ...createBookingDto,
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

    await sendMailer(createBookingDto.email, 'Booking OTP Verification', html);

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
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    if (!booking.isVerified) {
      throw new HttpException(
        'Please verify OTP before confirming booking',
        HttpStatus.BAD_REQUEST,
      );
    }

    const slot = await this.slotModel.findById(booking.slot);
    if (!slot) {
      throw new HttpException('Slot not found', HttpStatus.NOT_FOUND);
    }
    if (!slot.available || slot.isBooked) {
      throw new HttpException('Slot is already booked', HttpStatus.BAD_REQUEST);
    }

    booking.paymentAmount = confirmBookingDto.paymentAmount;
    booking.transactionId = confirmBookingDto.transactionId;
    await booking.save();

    await this.slotModel.findByIdAndUpdate(booking.slot, {
      isBooked: true,
      available: false,
    });

    return this.withPaymentSummary(booking, slot);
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
    const bookings = await this.bookingModel
      .find(whenCondition)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit)
      .populate('slot', 'basePrice date slotTime');
    const total = await this.bookingModel.countDocuments(whenCondition);
    const data = await Promise.all(
      bookings.map((booking) =>
        this.withPaymentSummary(
          booking,
          booking.slot as unknown as { basePrice?: number } | null,
        ),
      ),
    );
    return {
      data: data,
      meta: { total, page, limit },
    };
  }

  async getBookingById(bookingId: string) {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('slot', 'basePrice date slotTime');
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return this.withPaymentSummary(
      booking,
      booking.slot as unknown as { basePrice?: number } | null,
    );
  }

  async updateBooking(bookingId: string, updateBookingDto: UpdateBookingDto) {
    const booking = await this.bookingModel
      .findByIdAndUpdate(bookingId, updateBookingDto, { new: true })
      .populate('slot', 'basePrice date slotTime');
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return this.withPaymentSummary(
      booking,
      booking.slot as unknown as { basePrice?: number } | null,
    );
  }

  async deleteBooking(bookingId: string) {
    const booking = await this.bookingModel.findByIdAndDelete(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    return booking;
  }

  async confirmPayment(bookingId: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }
    if (booking.paymentStatus === 'completed') {
      throw new HttpException(
        'Payment already confirmed',
        HttpStatus.BAD_REQUEST,
      );
    }

    const slot = await this.slotModel
      .findById(booking.slot)
      .populate('user', 'fullName address city country');
    if (!slot) {
      throw new HttpException('Slot not found', HttpStatus.NOT_FOUND);
    }

    booking.paymentStatus = 'completed';
    await booking.save();

    await this.slotModel.findByIdAndUpdate(booking.slot, {
      isBooked: true,
      available: false,
    });

    const paymentSummary = await this.toPaymentSummary(
      booking.paymentAmount,
      slot?.basePrice,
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
        slot,
        paymentSummary,
      }),
    );

    return this.withPaymentSummary(booking, slot);
  }

  async cancelPayment(bookingId: string) {
    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', HttpStatus.NOT_FOUND);
    }

    const slot = await this.slotModel
      .findById(booking.slot)
      .populate('user', 'fullName address city country');

    booking.paymentStatus = 'failed';
    await booking.save();

    if (slot) {
      await this.slotModel.findByIdAndUpdate(booking.slot, {
        isBooked: false,
        available: true,
      });
    }

    const paymentSummary = await this.toPaymentSummary(
      booking.paymentAmount,
      slot?.basePrice,
      booking.couponCode,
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
        slot,
        paymentSummary,
      }),
    );

    return this.withPaymentSummary(booking, slot);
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

  private async withPaymentSummary(
    booking: BookingDocument,
    slot: { basePrice?: number } | null,
  ) {
    return {
      ...booking.toObject(),
      ...(await this.toPaymentSummary(
        booking.paymentAmount,
        slot?.basePrice,
        booking.couponCode,
      )),
    };
  }

  private buildPaymentEmail(params: {
    title: string;
    accentColor: string;
    message: string;
    booking: BookingDocument;
    slot: SlotDocument | null;
    paymentSummary: Awaited<ReturnType<BookingService['toPaymentSummary']>>;
  }) {
    const { title, accentColor, message, booking, slot, paymentSummary } =
      params;

    const slotDate = slot?.date
      ? new Date(slot.date).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : 'N/A';

    const owner = slot?.user as unknown as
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
            <td style="padding:8px 0; text-align:right; font-weight:bold;">${slot?.slotTime ?? 'N/A'}</td>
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
