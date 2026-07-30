import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ApplyCouponDto {
  @ApiProperty({
    example: '68873d4fd4ef0d9b0b5c1234',
    description: 'Booking ID where the coupon will be applied',
  })
  @IsString()
  @IsNotEmpty()
  bookingId!: string;

  @ApiProperty({
    example: 'SUMMER25',
    description: 'Coupon code to apply',
  })
  @IsString()
  @IsNotEmpty()
  couponCode!: string;
}
