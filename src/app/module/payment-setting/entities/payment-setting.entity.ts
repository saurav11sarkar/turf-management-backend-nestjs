import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentSettingDocument = HydratedDocument<PaymentSetting>;

@Schema({ timestamps: true })
export class PaymentSetting {
  // Kept for compatibility with payment settings created before agent numbers
  // were introduced. New clients use bkashAgentNumber.
  @Prop()
  bkashMerchantNumber!: string;

  @Prop()
  bkashAgentNumber?: string;

  @Prop()
  rocketAgentNumber?: string;

  @Prop()
  nagadNumber?: string;

  @Prop()
  minimumBookingAmount!: number;

  @Prop({ default: true })
  status!: boolean;
}

export const PaymentSettingSchema =
  SchemaFactory.createForClass(PaymentSetting);
