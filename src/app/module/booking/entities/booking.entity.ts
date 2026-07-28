import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, Types } from 'mongoose';

export type BookingDocument = HydratedDocument<Booking>;

@Schema({ timestamps: true })
export class Booking {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'Slot' })
  slot!: Types.ObjectId;

  @Prop()
  fullName!: string;

  @Prop()
  mobileNumber!: string;

  @Prop()
  email!: string;

  @Prop()
  otp?: string;

  @Prop()
  otpExpiry?: Date;

  @Prop({ default: false })
  isVerified!: boolean;

  @Prop()
  paymentAmount!: number;

  @Prop()
  transactionId!: string;

  @Prop()
  couponCode?: string;

  @Prop({ enum: ['pending', 'completed', 'failed'], default: 'pending' })
  paymentStatus!: string;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);
