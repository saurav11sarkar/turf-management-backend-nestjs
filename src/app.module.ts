
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import config from './app/config';
import { AuthModule } from './app/module/auth/auth.module';
import { BookingModule } from './app/module/booking/booking.module';
import { CouponModule } from './app/module/coupon/coupon.module';
import { DashboardModule } from './app/module/dashboard/dashboard.module';
import { PaymentModule } from './app/module/payment/payment.module';
import { ReviewModule } from './app/module/review/review.module';
import { SlotModule } from './app/module/slot/slot.module';
import { UserModule } from './app/module/user/user.module';
import { PaymentSettingModule } from './app/module/payment-setting/payment-setting.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRoot(config.mongoUri),
    UserModule,
    AuthModule,
    // ContactModule,
    DashboardModule,
    PaymentModule,
    SlotModule,
    ReviewModule,
    BookingModule,
    CouponModule,
    PaymentSettingModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
=======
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
import { FeaturedTurfModule } from './app/module/featured-turf/featured-turf.module';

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
    FeaturedTurfModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

