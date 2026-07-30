import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, Types } from 'mongoose';

export type BookingDocument = HydratedDocument<Booking>;

@Schema({ timestamps: true })
export class Booking {
  @Prop({ type: Date, required: true })
  date!: Date;

  @Prop({ required: true })
  slotTime!: string;

  @Prop({ default: 90 })
  durationMinutes!: number;

  @Prop({ default: 0 })
  basePrice!: number;

  // Snapshot of the provider that owned the template when this booking was made
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'User' })
  user?: Types.ObjectId;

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

  // True once payment is confirmed for this date+slotTime — this is what "locks" the slot
  @Prop({ default: false })
  isBooked!: boolean;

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

// One pending/OTP record per email per slot (keeps the sendOtp upsert idempotent)
BookingSchema.index({ date: 1, slotTime: 1, email: 1 }, { unique: true });

// DB-level lock: only one booking can hold a given date+slotTime at a time
BookingSchema.index(
  { date: 1, slotTime: 1 },
  { unique: true, partialFilterExpression: { isBooked: true } },
);
