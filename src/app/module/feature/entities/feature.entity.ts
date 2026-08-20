import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FeatureDocument = HydratedDocument<Feature>;

@Schema({ timestamps: true })
export class Feature {
  @Prop({ type: [String] })
  addFeature!: string[];
}

export const FeatureSchema = SchemaFactory.createForClass(Feature);
