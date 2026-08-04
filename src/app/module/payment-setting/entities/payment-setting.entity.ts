import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentSettingDocument = HydratedDocument<PaymentSetting>;

@Schema({ timestamps: true })
export class PaymentSetting {
  @Prop()
  bkashMerchantNumber!: string;

  @Prop()
  minimumBookingAmount!: number;

  @Prop({ default: true })
  status!: boolean;
}

export const PaymentSettingSchema =
  SchemaFactory.createForClass(PaymentSetting);
