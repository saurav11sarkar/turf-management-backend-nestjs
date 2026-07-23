import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;

@Schema({ timestamps: true })
export class Coupon {
  @Prop({ unique: true })
  couponCode!: string;

  @Prop({ enum: ['percentage', 'fixed'] })
  type!: string;

  @Prop()
  value!: number;

  @Prop()
  expiryDate!: Date;

  @Prop({ enum: ['active', 'inactive'] })
  status?: string;

  @Prop()
  usegeLimit?: number;

  @Prop()
  usegeCount?: number;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
