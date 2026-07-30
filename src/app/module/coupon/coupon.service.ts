import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { Coupon, CouponDocument } from './entities/coupon.entity';

@Injectable()
export class CouponService {
  constructor(
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
  ) {}

  async createCoupon(createCouponDto: CreateCouponDto) {
    createCouponDto.couponCode = createCouponDto.couponCode
      .trim()
      .toUpperCase();
    const couponExists = await this.couponModel.findOne({
      couponCode: createCouponDto.couponCode,
    });
    if (couponExists) {
      throw new HttpException('Coupon already exists', 400);
    }
    const result = await this.couponModel.create(createCouponDto);
    return result;
  }

  async getAllCoupons(filters: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(filters);
    const [total, data] = await Promise.all([
      this.couponModel.countDocuments(whereConditions),
      this.couponModel
        .find(whereConditions)
        .skip(skip)
        .limit(limit)
        .sort({ [sortBy]: sortOrder }),
    ]);

    return {
      meta: { page, limit, total },
      data,
    };
  }

  async getSingleCoupon(id: string) {
    const coupon = await this.couponModel.findById(id);
    if (!coupon) throw new HttpException('Coupon not found', 404);
    return coupon;
  }

  async updateCoupon(id: string, updateCouponDto: UpdateCouponDto) {
    if (updateCouponDto.couponCode) {
      updateCouponDto.couponCode = updateCouponDto.couponCode
        .trim()
        .toUpperCase();
      const couponExists = await this.couponModel.findOne({
        couponCode: updateCouponDto.couponCode,
        _id: { $ne: id },
      });
      if (couponExists) throw new HttpException('Coupon already exists', 400);
    }

    const coupon = await this.couponModel.findByIdAndUpdate(
      id,
      updateCouponDto,
      { new: true, runValidators: true },
    );
    if (!coupon) throw new HttpException('Coupon not found', 404);
    return coupon;
  }

  async deleteCoupon(id: string) {
    const coupon = await this.couponModel.findByIdAndDelete(id);
    if (!coupon) throw new HttpException('Coupon not found', 404);
    return coupon;
  }
}
