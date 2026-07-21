import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BookingService } from './booking.service';
import {
  ConfirmBookingDto,
  CreateBookingDto,
  VerifyBookingOtpDto,
} from './dto/create-booking.dto';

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
      message: 'Booking confirmed successfully',
      data: result,
    };
  }
}
