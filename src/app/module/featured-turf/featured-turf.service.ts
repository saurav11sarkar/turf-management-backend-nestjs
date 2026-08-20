import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { Review, ReviewDocument } from '../review/entities/review.entity';
import { CreateFeaturedTurfDto } from './dto/create-featured-turf.dto';
import { UpdateFeaturedTurfDto } from './dto/update-featured-turf.dto';
import {
  FeaturedTurf,
  FeaturedTurfDocument,
} from './entities/featured-turf.entity';

@Injectable()
export class FeaturedTurfService {
  constructor(
    @InjectModel(FeaturedTurf.name)
    private featuredTurfModel: Model<FeaturedTurfDocument>,
    @InjectModel(Review.name)
    private reviewModel: Model<ReviewDocument>,
  ) {}

  async createFeaturedTurf(createFeaturedTurfDto: CreateFeaturedTurfDto) {
    const [rating] = await this.reviewModel.aggregate<{
      averageRating: number;
    }>([
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
        },
      },
    ]);

    const averageRating = Number((rating?.averageRating ?? 0).toFixed(1));

    const result = await this.featuredTurfModel.create({
      ...createFeaturedTurfDto,
      averageRating,
    });
    return result;
  }

  async getAllFeaturedTurfs(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, [
      'name',
      'location',
      'teams',
    ]);

    const result = await this.featuredTurfModel
      .find(whereConditions)
      .limit(limit)
      .skip(skip)
      .sort({ [sortBy]: sortOrder });

    const total = await this.featuredTurfModel.countDocuments(whereConditions);

    return {
      data: result,
      meta: {
        page,
        limit,
        total,
      },
    };
  }

  async getSingleFeaturedTurf(id: string) {
    const featuredTurf = await this.featuredTurfModel.findById(id);
    if (!featuredTurf) {
      throw new HttpException('Featured Turf not found', 404);
    }
    return featuredTurf;
  }

  async updateFeaturedTurf(
    id: string,
    updateFeaturedTurfDto: UpdateFeaturedTurfDto,
  ) {
    const featuredTurf = await this.featuredTurfModel.findByIdAndUpdate(
      id,
      updateFeaturedTurfDto,
      { new: true },
    );
    if (!featuredTurf) {
      throw new HttpException('Featured Turf not found', 404);
    }

    return featuredTurf;
  }

  async removeFeaturedTurf(id: string) {
    const featuredTurf = await this.featuredTurfModel.findByIdAndDelete(id);
    if (!featuredTurf) {
      throw new HttpException('Featured Turf not found', 404);
    }

    return featuredTurf;
  }
}
