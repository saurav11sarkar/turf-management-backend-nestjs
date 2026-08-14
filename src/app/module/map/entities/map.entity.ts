import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MapDocument = HydratedDocument<Map>;

@Schema({ timestamps: true })
export class Map {
  @Prop({ required: true })
  name!: string;
}

export const MapSchema = SchemaFactory.createForClass(Map);
