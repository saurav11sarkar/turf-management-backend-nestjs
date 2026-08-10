import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, Types } from 'mongoose';

export type BookingDocument = HydratedDocument<Booking>;

@Schema({ timestamps: true })
export class Booking {
  @Prop({ type: Date, required: true })
  date!: Date;

  @Prop({ required: true })
  slotTime!: string;

  @Prop({ min: 0, max: 1439 })
  slotStartMinutes?: number;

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

  @Prop({ min: 1 })
  capacityPosition?: number;

  @Prop()
  paymentAmount!: number;

  // Final payable price captured when payment confirms the booking. Keeping
  // this snapshot makes historical revenue stable if a coupon changes later.
  @Prop({ min: 0 })
  totalAmount?: number;

  @Prop({ min: 0 })
  discountAmount?: number;

  @Prop()
  transactionId!: string;

  @Prop({ enum: ['bkash', 'rocket', 'nagad'] })
  paymentMethod?: string;

  @Prop()
  senderMobile?: string;

  @Prop({ type: Date })
  confirmedAt?: Date;

  @Prop()
  couponCode?: string;

  @Prop({
    enum: ['pending', 'completed', 'failed', 'cancelled'],
    default: 'pending',
  })
  paymentStatus!: string;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);

// Reuse only an unfinished OTP attempt. Confirmed bookings remain separate so
// the same customer can reserve another place when the slot has capacity.
BookingSchema.index(
  { date: 1, slotTime: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { isBooked: false },
    name: 'date_1_slotTime_1_email_1_pending',
  },
);

// DB-level lock: each confirmed booking occupies one numbered capacity position.
BookingSchema.index(
  { date: 1, slotTime: 1, capacityPosition: 1 },
  { unique: true, partialFilterExpression: { isBooked: true } },
);

// Dashboard, admin filters, and newest-first lists use these fields together.
BookingSchema.index({ paymentStatus: 1, date: 1 });
BookingSchema.index({ paymentStatus: 1, createdAt: -1 });
BookingSchema.index({ isBooked: 1, slotTime: 1 });
BookingSchema.index({ date: -1, slotStartMinutes: -1 });
BookingSchema.index({ confirmedAt: -1 });
BookingSchema.index({ createdAt: -1 });
