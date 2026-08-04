import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, Types } from 'mongoose';
import { Day } from '../constants';

export type SlotDocument = HydratedDocument<Slot>;

// One row = a recurring weekly rule: "every <day> at <slotTime>, this price/duration".
// The actual per-date availability is computed on read by merging these rules with Bookings.
@Schema({ timestamps: true })
export class Slot {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'User' })
  user!: Types.ObjectId;

  @Prop({ enum: Day, required: true })
  day!: Day;

  @Prop({ required: true })
  slotTime!: string;

  @Prop({ default: 90 })
  durationMinutes!: number;

  @Prop({ default: 0 })
  basePrice!: number;

  @Prop({ default: 1, min: 1 })
  capacity!: number;
}

export const SlotSchema = SchemaFactory.createForClass(Slot);
SlotSchema.index({ day: 1, slotTime: 1 }, { unique: true });
