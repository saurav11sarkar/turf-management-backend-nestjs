import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import { ApplyCouponDto } from './dto/apply-coupon.dto';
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

  async applyCoupon(applyCouponDto: ApplyCouponDto) {
    const { bookingId, couponCode } = applyCouponDto;
    const code = couponCode.trim().toUpperCase();

    const booking = await this.bookingModel.findById(bookingId);
    if (!booking) {
      throw new HttpException('Booking not found', 404);
    }
    if (booking.paymentStatus === 'completed') {
      throw new HttpException(
        'Cannot apply a coupon to a booking that is already paid',
        400,
      );
    }
    if (booking.couponCode) {
      throw new HttpException(
        'A coupon has already been applied to this booking',
        400,
      );
    }

    const coupon = await this.couponModel.findOne({ couponCode: code });
    if (!coupon) {
      throw new HttpException('Invalid coupon code', 400);
    }
    if (coupon.status === 'inactive') {
      throw new HttpException('This coupon is not active', 400);
    }
    if (coupon.expiryDate && coupon.expiryDate < new Date()) {
      throw new HttpException('This coupon has expired', 400);
    }
    if (
      coupon.usegeLimit !== undefined &&
      (coupon.usegeCount ?? 0) >= coupon.usegeLimit
    ) {
      throw new HttpException('This coupon has reached its usage limit', 400);
    }

    booking.couponCode = coupon.couponCode;
    await booking.save();

    coupon.usegeCount = (coupon.usegeCount ?? 0) + 1;
    await coupon.save();

    const baseAmount = booking.basePrice ?? 0;
    const discountAmount =
      coupon.type === 'fixed'
        ? Math.min(Math.max(coupon.value ?? 0, 0), baseAmount)
        : Math.min(
            Math.max((baseAmount * (coupon.value ?? 0)) / 100, 0),
            baseAmount,
          );

    return {
      ...booking.toObject(),
      baseAmount,
      discountAmount,
      totalAmount: Math.max(baseAmount - discountAmount, 0),
      coupon: {
        couponCode: coupon.couponCode,
        type: coupon.type,
        value: coupon.value,
      },
    };
  }
}
