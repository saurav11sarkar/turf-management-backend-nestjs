import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from 'src/app/helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import { CreateCouponDto } from './dto/create-coupon.dto';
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

  async applyCoupon(bookingId: string, couponCode: string) {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('slot', 'basePrice');
    if (!booking) {
      throw new HttpException('Booking not found', 404);
    }
    const coupon = await this.couponModel.findOne({
      couponCode,
    });
    if (!coupon) {
      throw new HttpException('Coupon not found', 404);
    }

    if (coupon.status === 'inactive') {
      throw new HttpException('Coupon is inactive', 400);
    }

    if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
      throw new HttpException('Coupon has expired', 400);
    }

    if (
      typeof coupon.usegeLimit === 'number' &&
      (coupon.usegeCount ?? 0) >= coupon.usegeLimit
    ) {
      throw new HttpException('Coupon usage limit reached', 400);
    }

    const slot = booking.slot as unknown as { basePrice?: number } | null;
    const totalAmount = slot?.basePrice ?? 0;

    let discountAmount = 0;
    if (coupon.type === 'fixed') {
      discountAmount = coupon.value;
    } else if (coupon.type === 'percentage') {
      discountAmount = (totalAmount * coupon.value) / 100;
    }

    discountAmount = Math.min(Math.max(discountAmount, 0), totalAmount);
    booking.couponCode = coupon.couponCode;
    await booking.save();

    return {
      ...booking.toObject(),
      totalAmount,
      discountAmount,
      payableAmount: Math.max(totalAmount - discountAmount, 0),
      coupon: {
        couponCode: coupon.couponCode,
        type: coupon.type,
        value: coupon.value,
      },
    };
  }
}
