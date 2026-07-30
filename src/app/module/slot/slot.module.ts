import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../booking/entities/booking.entity';
import { Slot, SlotSchema } from './entities/slot.entity';
import { SlotController } from './slot.controller';
import { SlotService } from './slot.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Slot.name, schema: SlotSchema },
      { name: Booking.name, schema: BookingSchema },
    ]),
  ],
  controllers: [SlotController],
  providers: [SlotService],
  exports: [SlotService],
})
export class SlotModule {}
