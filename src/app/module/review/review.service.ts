import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import { fileUpload } from '../../helpers/fileUploder';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { CreateReviewDto } from './dto/create-review.dto';
import { Review, ReviewDocument } from './entities/review.entity';
import { UpdateReviewDto } from './dto/update-review.dto';

@Injectable()
export class ReviewService {
  constructor(
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
  ) {}
  async createReview(
    createReviewDto: CreateReviewDto,
    files?: {
      yourPhoto?: Express.Multer.File[];
      matchPhoto?: Express.Multer.File[];
    },
  ): Promise<Review> {
    if (files?.yourPhoto?.[0]) {
      const uploadedYourPhoto = await fileUpload.uploadToCloudinary(
        files.yourPhoto[0],
      );
      createReviewDto.yourPhoto = uploadedYourPhoto.url;
    }
    if (files?.matchPhoto?.[0]) {
      const uploadedMatchPhoto = await fileUpload.uploadToCloudinary(
        files.matchPhoto[0],
      );
      createReviewDto.matchPhoto = uploadedMatchPhoto.url;
    }
    const result = await this.reviewModel.create(createReviewDto);
    return result;
  }

  async getAllReview(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, ['name', 'review']);
    const [total, result] = await Promise.all([
      this.reviewModel
        .countDocuments(whereConditions)
        .skip(skip)
        .limit(limit)
        .sort({ [sortBy]: sortOrder }),
      this.reviewModel
        .find(whereConditions)
        .skip(skip)
        .limit(limit)
        .sort({ [sortBy]: sortOrder }),
    ]);
    return {
      meta: {
        page,
        limit,
        total,
      },
      data: result,
    };
  }

  async getSingleReview(id: string) {
    const result = await this.reviewModel.findById(id);
    return result;
  }

  async updateReview(
    id: string,
    updateReviewDto: UpdateReviewDto,
    files?: {
      yourPhoto?: Express.Multer.File[];
      matchPhoto?: Express.Multer.File[];
    },
  ) {
    if (files?.yourPhoto?.[0]) {
      const uploadedYourPhoto = await fileUpload.uploadToCloudinary(
        files.yourPhoto[0],
      );
      updateReviewDto.yourPhoto = uploadedYourPhoto.url;
    }
    if (files?.matchPhoto?.[0]) {
      const uploadedMatchPhoto = await fileUpload.uploadToCloudinary(
        files.matchPhoto[0],
      );
      updateReviewDto.matchPhoto = uploadedMatchPhoto.url;
    }
    const result = await this.reviewModel.findByIdAndUpdate(
      id,
      updateReviewDto,
      {
        new: true,
      },
    );
    return result;
  }

  async deleteReview(id: string) {
    const result = await this.reviewModel.findByIdAndDelete(id);
    return result;
  }
}
