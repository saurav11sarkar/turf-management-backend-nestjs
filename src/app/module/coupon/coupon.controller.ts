import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { CouponService } from './coupon.service';
import { ApplyCouponDto } from './dto/apply-coupon.dto';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';

@ApiTags('Coupon')
@Controller('coupon')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Post()
  @ApiOperation({ summary: 'Create Coupon' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.CREATED)
  async createCoupon(@Body() createCouponDto: CreateCouponDto) {
    const result = await this.couponService.createCoupon(createCouponDto);

    return {
      message: 'Coupon created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get All Coupon' })
  @ApiQuery({ name: 'couponCode', required: false })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async getAllCoupons(@Req() req: Request) {
    const filters = pick(req.query, ['couponCode', 'type', 'status']);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
    const result = await this.couponService.getAllCoupons(filters, options);

    return {
      message: 'Coupons retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get Single Coupon' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async getSingleCoupon(@Param('id') id: string) {
    const result = await this.couponService.getSingleCoupon(id);
    return {
      message: 'Coupon retrieved successfully',
      data: result,
    };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update Coupon' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updateCoupon(
    @Param('id') id: string,
    @Body() updateCouponDto: UpdateCouponDto,
  ) {
    const result = await this.couponService.updateCoupon(id, updateCouponDto);
    return {
      message: 'Coupon updated successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete Coupon' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async deleteCoupon(@Param('id') id: string) {
    const result = await this.couponService.deleteCoupon(id);
    return {
      message: 'Coupon deleted successfully',
      data: result,
    };
  }

  @Post('apply')
  @ApiOperation({
    summary:
      'Apply a coupon code to a booking (before payment is confirmed)',
  })
  @HttpCode(HttpStatus.OK)
  async applyCoupon(@Body() applyCouponDto: ApplyCouponDto) {
    const result = await this.couponService.applyCoupon(applyCouponDto);
    return {
      message: 'Coupon applied successfully',
      data: result,
    };
  }
}
