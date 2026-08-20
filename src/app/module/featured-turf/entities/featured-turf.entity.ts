import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FeaturedTurfDocument = HydratedDocument<FeaturedTurf>;

@Schema({ timestamps: true })
export class FeaturedTurf {
  @Prop()
  name!: string;

  @Prop()
  location!: string;

  @Prop()
  openHours!: string;

  @Prop()
  teams!: string;

  @Prop()
  fromPrice!: number;

  @Prop()
  averageRating!: number;
}

export const FeaturedTurfSchema = SchemaFactory.createForClass(FeaturedTurf);
