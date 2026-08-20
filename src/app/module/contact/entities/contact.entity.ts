<<<<<<< HEAD
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ContactDocument = HydratedDocument<Contact>;

@Schema({ timestamps: true })
export class Contact {
  @Prop()
  phone!: string;

  @Prop()
  email!: string;

  @Prop()
  location!: string;

  @Prop()
  hours!: string;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);
=======
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ContactDocument = HydratedDocument<Contact>;

@Schema({ timestamps: true })
export class Contact {
  @Prop()
  fullName!: string;

  @Prop()
  email!: string;

  @Prop()
  phoneNumber!: string;

  @Prop()
  message!: string;
}

export const ContactSchema = SchemaFactory.createForClass(Contact);
>>>>>>> bb80e78938f23132c0eeb7a46c28f45825395a09
