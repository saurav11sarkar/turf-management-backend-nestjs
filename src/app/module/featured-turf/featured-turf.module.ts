import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  FeaturedTurf,
  FeaturedTurfSchema,
} from './entities/featured-turf.entity';
import { Review, ReviewSchema } from '../review/entities/review.entity';
import { FeaturedTurfController } from './featured-turf.controller';
import { FeaturedTurfService } from './featured-turf.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FeaturedTurf.name, schema: FeaturedTurfSchema },
      { name: Review.name, schema: ReviewSchema },
    ]),
  ],
  controllers: [FeaturedTurfController],
  providers: [FeaturedTurfService],
})
export class FeaturedTurfModule {}
