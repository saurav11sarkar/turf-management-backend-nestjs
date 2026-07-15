import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { HydratedDocument, Types } from 'mongoose';

export type SlotDocument = HydratedDocument<Slot>;

@Schema({ timestamps: true })
export class Slot {
  @Prop({ type: mongoose.Schema.Types.ObjectId, ref: 'User' })
  user!: Types.ObjectId;

  @Prop()
  day!: string;

  @Prop()
  slotTime!: string;

  @Prop({ default: 90 })
  durationMinutes!: number;

  @Prop({ default: 0 })
  basePrice!: number;

  @Prop({ default: true })
  available!: boolean;

  @Prop({ default: false })
  isBooked!: boolean;

  @Prop()
  note!: string;
}

export const SlotSchema = SchemaFactory.createForClass(Slot);
SlotSchema.index({ user: 1, day: 1, slotTime: 1 }, { unique: true });
