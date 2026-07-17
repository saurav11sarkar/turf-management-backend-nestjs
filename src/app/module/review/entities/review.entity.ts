import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ReviewDocument = HydratedDocument<Review>;

@Schema({ timestamps: true })
export class Review {
  @Prop()
  name!: string;

  @Prop({ max: 5, min: 1 })
  rating!: number;

  @Prop()
  yourPhoto!: string;

  @Prop()
  matchPhoto!: string;

  @Prop()
  review!: string;
}

export const ReviewSchema = SchemaFactory.createForClass(Review);
