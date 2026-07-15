import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from '../user/entities/user.entity';
import { Slot, SlotSchema } from './entities/slot.entity';
import { SlotController } from './slot.controller';
import { SlotService } from './slot.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Slot.name, schema: SlotSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [SlotController],
  providers: [SlotService],
})
export class SlotModule {}
