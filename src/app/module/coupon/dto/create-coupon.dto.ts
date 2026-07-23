import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export enum CouponType {
  PERCENTAGE = 'percentage',
  FIXED = 'fixed',
}

export enum CouponStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export class CreateCouponDto {
  @ApiProperty({
    example: 'SUMMER25',
    description: 'Unique coupon code',
  })
  @IsString()
  @IsNotEmpty()
  couponCode!: string;

  @ApiProperty({
    enum: CouponType,
    example: CouponType.PERCENTAGE,
    description: 'Discount type: percentage or fixed amount',
  })
  @IsEnum(CouponType)
  type!: CouponType;

  @ApiProperty({
    example: 25,
    description: 'Discount value (percent or fixed amount based on type)',
  })
  @IsNumber()
  @Min(0)
  value!: number;

  @ApiProperty({
    example: '2026-12-31T23:59:59.000Z',
    description: 'Coupon expiry date (ISO 8601)',
  })
  @IsDateString()
  expiryDate!: string;

  @ApiPropertyOptional({
    enum: CouponStatus,
    default: CouponStatus.ACTIVE,
    description: 'Coupon status',
  })
  @IsOptional()
  @IsEnum(CouponStatus)
  status?: CouponStatus;

  @ApiPropertyOptional({
    example: 100,
    description: 'Maximum number of times the coupon can be used',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  usegeLimit?: number;

  @ApiPropertyOptional({
    example: 0,
    default: 0,
    description: 'Number of times the coupon has been used',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  usegeCount?: number;
}
