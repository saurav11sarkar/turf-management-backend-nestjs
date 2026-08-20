import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { CreateFeatureDto } from './dto/create-feature.dto';
import { UpdateFeatureDto } from './dto/update-feature.dto';
import { Feature, FeatureDocument } from './entities/feature.entity';

@Injectable()
export class FeatureService {
  constructor(
    @InjectModel(Feature.name) private featureModel: Model<FeatureDocument>,
  ) {}

  async createFeature(createFeatureDto: CreateFeatureDto) {
    const result = await this.featureModel.create(createFeatureDto);
    return result;
  }

  async getAllFeatures(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, ['addFeature']);

    const result = await this.featureModel
      .find(whereConditions)
      .limit(limit)
      .skip(skip)
      .sort({ [sortBy]: sortOrder });

    const total = await this.featureModel.countDocuments(whereConditions);

    return {
      data: result,
      meta: {
        page,
        limit,
        total,
      },
    };
  }

  async getSingleFeature(id: string) {
    const feature = await this.featureModel.findById(id);
    if (!feature) {
      throw new HttpException('Feature not found', 404);
    }
    return feature;
  }

  async updateFeature(id: string, updateFeatureDto: UpdateFeatureDto) {
    const feature = await this.featureModel.findByIdAndUpdate(
      id,
      updateFeatureDto,
      { new: true },
    );
    if (!feature) {
      throw new HttpException('Feature not found', 404);
    }
    return feature;
  }

  async removeFeature(id: string) {
    const feature = await this.featureModel.findByIdAndDelete(id);
    if (!feature) {
      throw new HttpException('Feature not found', 404);
    }
    return feature;
  }

  async addFeatureItems(id: string, items: string[]) {
    const feature = await this.featureModel.findByIdAndUpdate(
      id,
      { $addToSet: { addFeature: { $each: items } } },
      { new: true },
    );
    if (!feature) {
      throw new HttpException('Feature not found', 404);
    }
    return feature;
  }

  async removeFeatureItems(id: string, items: string) {
    const feature = await this.featureModel.findByIdAndUpdate(
      id,
      {
        $pull: {
          addFeature: items,
        },
      },
      {
        new: true,
      },
    );

    if (!feature) {
      throw new HttpException('Feature not found', HttpStatus.NOT_FOUND);
    }

    return feature;
  }
}
