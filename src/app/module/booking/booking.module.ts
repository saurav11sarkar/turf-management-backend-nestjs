import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Coupon, CouponSchema } from '../coupon/entities/coupon.entity';
import { Payment, PaymentSchema } from '../payment/entities/payment.entity';
import { SlotModule } from '../slot/slot.module';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { Booking, BookingSchema } from './entities/booking.entity';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Booking.name, schema: BookingSchema },
      { name: Coupon.name, schema: CouponSchema },
      { name: Payment.name, schema: PaymentSchema },
    ]),
    SlotModule,
  ],
  controllers: [BookingController],
  providers: [BookingService],
})
export class BookingModule {}
