import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PaymentSetting,
  PaymentSettingSchema,
} from './entities/payment-setting.entity';
import { PaymentSettingController } from './payment-setting.controller';
import { PaymentSettingService } from './payment-setting.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PaymentSetting.name, schema: PaymentSettingSchema },
    ]),
  ],
  controllers: [PaymentSettingController],
  providers: [PaymentSettingService],
})
export class PaymentSettingModule {}
