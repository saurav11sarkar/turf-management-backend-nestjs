import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import sendMailer from '../../helpers/sendMailer';
import { Slot, SlotDocument } from '../slot/entities/slot.entity';
import {
  ConfirmBookingDto,
  CreateBookingDto,
  VerifyBookingOtpDto,
} from './dto/create-booking.dto';
import { Booking, BookingDocument } from './entities/booking.entity';

const OTP_EXPIRY_MINUTES = 10;

@Injectable()
export class BookingService {
  constructor(
    @InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
    @InjectModel(Slot.name) private slotModel: Model<SlotDocument>,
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

    return booking;
  }
}
