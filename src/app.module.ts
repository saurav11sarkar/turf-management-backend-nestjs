import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import config from './app/config';
import { AuthModule } from './app/module/auth/auth.module';
import { SlotModule } from './app/module/slot/slot.module';
import { ReviewModule } from './app/module/review/review.module';
import { BookingModule } from './app/module/booking/booking.module';
import { CouponModule } from './app/module/coupon/coupon.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRoot(config.mongoUri),
    // UserModule,
    AuthModule,
    // ContactModule,
    // DashboardModule,
    // SubscribeModule,
    // PaymentModule,
    // WebhookModule,
    SlotModule,
    ReviewModule,
    BookingModule,
    CouponModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
