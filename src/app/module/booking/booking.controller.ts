import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { BookingService } from './booking.service';
import {
  ConfirmBookingDto,
  CreateBookingDto,
  VerifyBookingOtpDto,
} from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';

const formatPaymentNote = (booking: {
  paidAmount: number;
  dueAmount: number;
  totalAmount: number;
}) =>
  booking.dueAmount > 0
    ? `Paid ৳${booking.paidAmount} of ৳${booking.totalAmount} — ৳${booking.dueAmount} due.`
    : `Fully paid (৳${booking.paidAmount}).`;

@ApiTags('Booking')
@Controller('booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Post(':slotId/send-otp')
  @ApiOperation({
    summary: 'Submit customer details for a slot and send OTP to email',
  })
  @HttpCode(HttpStatus.OK)
  async sendOtp(
    @Param('slotId') slotId: string,
    @Body() createBookingDto: CreateBookingDto,
  ) {
    const result = await this.bookingService.sendOtp(slotId, createBookingDto);
    return {
      message: 'OTP sent to your email',
      data: result,
    };
  }

  @Post(':bookingId/reset-otp')
  @ApiOperation({ summary: 'Reset OTP for a booking' })
  @HttpCode(HttpStatus.OK)
  async resetOtp(@Param('bookingId') bookingId: string) {
    const result = await this.bookingService.resetOtp(bookingId);
    return {
      message: 'OTP reset successfully',
      data: result,
    };
  }

  @Post(':bookingId/verify-otp')
  @ApiOperation({ summary: 'Verify OTP sent to email' })
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Param('bookingId') bookingId: string,
    @Body() verifyBookingOtpDto: VerifyBookingOtpDto,
  ) {
    const result = await this.bookingService.verifyOtp(
      bookingId,
      verifyBookingOtpDto,
    );
    return {
      message: 'OTP verified successfully',
      data: result,
    };
  }

  @Patch(':bookingId/confirm')
  @ApiOperation({ summary: 'Submit payment details to confirm booking' })
  @HttpCode(HttpStatus.OK)
  async confirmBooking(
    @Param('bookingId') bookingId: string,
    @Body() confirmBookingDto: ConfirmBookingDto,
  ) {
    const result = await this.bookingService.confirmBooking(
      bookingId,
      confirmBookingDto,
    );
    return {
      message: `Booking confirmed successfully. ${formatPaymentNote(result)}`,
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all bookings' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @ApiQuery({ name: 'searchTerm', required: false })
  @ApiQuery({ name: 'fullName', required: false })
  @ApiQuery({ name: 'mobileNumber', required: false })
  @ApiQuery({ name: 'email', required: false })
  @ApiQuery({ name: 'paymentStatus', required: false })
  @ApiQuery({ name: 'transactionId', required: false })
  @ApiQuery({ name: 'paymentAmount', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['asc', 'desc'] })
  @HttpCode(HttpStatus.OK)
  async getAllBookings(@Req() req: Request) {
    const filters = pick(req.query, [
      'fullName',
      'mobileNumber',
      'email',
      'paymentStatus',
      'transactionId',
      'paymentAmount',
    ]);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.bookingService.getAllBookings(filters, options);
    return {
      message: 'Bookings fetched successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':bookingId')
  @ApiOperation({ summary: 'Get a single booking by id' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async getBookingById(@Param('bookingId') bookingId: string) {
    const result = await this.bookingService.getBookingById(bookingId);
    return {
      message: `Booking fetched successfully. ${formatPaymentNote(result)}`,
      data: result,
    };
  }

  @Patch(':bookingId')
  @ApiOperation({ summary: 'Update a booking' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updateBooking(
    @Param('bookingId') bookingId: string,
    @Body() updateBookingDto: UpdateBookingDto,
  ) {
    const result = await this.bookingService.updateBooking(
      bookingId,
      updateBookingDto,
    );
    return {
      message: `Booking updated successfully. ${formatPaymentNote(result)}`,
      data: result,
    };
  }

  @Delete(':bookingId')
  @ApiOperation({ summary: 'Delete a booking' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async deleteBooking(@Param('bookingId') bookingId: string) {
    const result = await this.bookingService.deleteBooking(bookingId);
    return {
      message: 'Booking deleted successfully',
      data: result,
    };
  }

  @Patch(':bookingId/confirm-payment')
  @ApiOperation({
    summary:
      'Confirm payment for a booking (locks the slot and emails the customer with amount, slot time and location)',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async confirmPayment(@Param('bookingId') bookingId: string) {
    const result = await this.bookingService.confirmPayment(bookingId);
    return {
      message: `Payment confirmed successfully. ${formatPaymentNote(result)}`,
      data: result,
    };
  }

  @Patch(':bookingId/cancel-payment')
  @ApiOperation({
    summary:
      'Cancel payment for a booking (releases the slot and emails the customer)',
  })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async cancelPayment(@Param('bookingId') bookingId: string) {
    const result = await this.bookingService.cancelPayment(bookingId);
    return {
      message: `Payment cancelled successfully. ${formatPaymentNote(result)}`,
      data: result,
    };
  }
}
