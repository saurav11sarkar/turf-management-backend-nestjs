import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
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
}
