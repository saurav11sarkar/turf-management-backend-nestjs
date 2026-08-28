import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import config from './app/config';
import { AuthModule } from './app/module/auth/auth.module';
import { BookingModule } from './app/module/booking/booking.module';
import { ContactModule } from './app/module/contact/contact.module';
import { CouponModule } from './app/module/coupon/coupon.module';
import { DashboardModule } from './app/module/dashboard/dashboard.module';
import { MapModule } from './app/module/map/map.module';
import { PaymentSettingModule } from './app/module/payment-setting/payment-setting.module';
import { PaymentModule } from './app/module/payment/payment.module';
import { ReviewModule } from './app/module/review/review.module';
import { SlotModule } from './app/module/slot/slot.module';
import { UserModule } from './app/module/user/user.module';
import { FeatureModule } from './app/module/feature/feature.module';
<<<<<<< HEAD
=======
import { FeaturedTurfModule } from './app/module/featured-turf/featured-turf.module';
>>>>>>> fc50e63906d5014ba2b2b4a86b6d6a797fd88a25

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRoot(config.mongoUri),
    UserModule,
    AuthModule,
    ContactModule,
    DashboardModule,
    PaymentModule,
    SlotModule,
    ReviewModule,
    BookingModule,
    CouponModule,
    PaymentSettingModule,
    MapModule,
    FeatureModule,
<<<<<<< HEAD
=======
    FeaturedTurfModule,
>>>>>>> fc50e63906d5014ba2b2b4a86b6d6a797fd88a25
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
