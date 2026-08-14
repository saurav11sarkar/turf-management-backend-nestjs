import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { CreateMapDto } from './dto/create-map.dto';
import { UpdateMapDto } from './dto/update-map.dto';
import { MapDocument } from './entities/map.entity';

@Injectable()
export class MapService {
  constructor(@InjectModel(Map.name) private mapModel: Model<MapDocument>) {}

  async createMap(createMapDto: CreateMapDto) {
    const result = await this.mapModel.create(createMapDto);
    return result;
  }

  async getAllMaps(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, ['name']);

    const result = await this.mapModel
      .find(whereConditions)
      .limit(limit)
      .skip(skip)
      .sort({ [sortBy]: sortOrder });

    const total = await this.mapModel.countDocuments(whereConditions);

    return {
      data: result,
      meta: {
        page,
        limit,
        total,
      },
    };
  }

  async getSingleMap(id: string) {
    const map = await this.mapModel.findById(id);
    if (!map) {
      throw new HttpException('Map not found', 404);
    }
    return map;
  }

  async updateMap(id: string, updateMapDto: UpdateMapDto) {
    const map = await this.mapModel.findByIdAndUpdate(id, updateMapDto, {
      new: true,
    });
    if (!map) {
      throw new HttpException('Map not found', 404);
    }
    return map;
  }

  async removeMap(id: string) {
    const map = await this.mapModel.findByIdAndDelete(id);
    if (!map) {
      throw new HttpException('Map not found', 404);
    }
    return map;
  }
}
