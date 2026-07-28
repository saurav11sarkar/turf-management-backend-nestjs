import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from 'src/app/helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { Coupon, CouponDocument } from './entities/coupon.entity';

@Injectable()
export class CouponService {
  constructor(
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
  ) {}

  async createCoupon(createCouponDto: CreateCouponDto) {
    const couponExists = await this.couponModel.findOne({
      couponCode: createCouponDto.couponCode,
    });
    if (couponExists) {
      throw new HttpException('Coupon already exists', 400);
    }
    const result = await this.couponModel.create(createCouponDto);
    return result;
  }

  async geyAllCoupon(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);

    const whenCondition = buildWhereConditions(params, [
      'couponCode',
      'type',
      'status',
    ]);

    const [result, total] = await Promise.all([
      this.couponModel
        .find(whenCondition)
        .skip(skip)
        .limit(limit)
        .sort({
          [`${sortBy}`]: sortOrder,
        }),
      this.couponModel.countDocuments(whenCondition),
    ]);
    return {
      data: result,
      meta: {
        total,
        page,
        limit,
      },
    };
  }

  async getSingleCoupon(id: string) {
    const coupon = await this.couponModel.findById(id);
    if (!coupon) {
      throw new HttpException('Coupon not found', 404);
    }
    return coupon;
  }

  async updateCoupon(id: string, updateCouponDto: CreateCouponDto) {
    const coupon = await this.couponModel.findByIdAndUpdate(
      id,
      updateCouponDto,
      {
        new: true,
      },
    );
    if (!coupon) {
      throw new HttpException('Coupon not found', 404);
    }
    return coupon;
  }

  async deleteCoupon(id: string) {
    const coupon = await this.couponModel.findByIdAndDelete(id);
    if (!coupon) {
      throw new HttpException('Coupon not found', 404);
    }
    return coupon;
  }
}
