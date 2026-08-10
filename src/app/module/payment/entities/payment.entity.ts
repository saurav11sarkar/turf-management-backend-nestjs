import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentDocument = HydratedDocument<Payment>;

@Schema({ timestamps: true })
export class Payment {
  @Prop()
  useremail!: string;

  @Prop()
  bookingId!: string;

  @Prop()
  transactionId!: string;

  @Prop()
  amount!: number;

  @Prop({ enum: ['bkash', 'rocket', 'nagad'] })
  paymentMethod?: string;

  @Prop()
  senderMobile?: string;

  @Prop({ default: 'booking' })
  paymentType!: string;

  @Prop({
    type: String,
    enum: ['pending', 'completed', 'cancelled'],
    default: 'pending',
  })
  status!: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

PaymentSchema.index({ status: 1, createdAt: -1 });
PaymentSchema.index({ paymentType: 1, createdAt: -1 });
PaymentSchema.index({ bookingId: 1, createdAt: -1 });
PaymentSchema.index({ createdAt: -1 });
PaymentSchema.index({ amount: -1 });
