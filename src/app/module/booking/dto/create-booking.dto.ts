import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ example: '2026-08-28', description: 'YYYY-MM-DD' })
  @IsString()
  @IsNotEmpty()
  date!: string;

  @ApiProperty({ example: '9:00 AM - 10:30 AM' })
  @IsString()
  @IsNotEmpty()
  slotTime!: string;

  @ApiProperty({ example: 'Saurav Sarkar' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: '+8801XXXXXXXXX' })
  @IsString()
  @IsNotEmpty()
  mobileNumber!: string;

  @ApiProperty({ example: 'saurav@example.com' })
  @IsEmail({}, { message: 'Valid email is required' })
  @IsNotEmpty()
  email!: string;
}

export class VerifyBookingOtpDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  otp!: string;
}

export class ConfirmBookingDto {
  @ApiProperty({ example: 200 })
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  @Type(() => Number)
  paymentAmount!: number;

  @ApiProperty({ example: 'TXN123456' })
  @IsString()
  @IsNotEmpty()
  transactionId!: string;

  @ApiProperty({ example: 'bkash', enum: ['bkash', 'rocket', 'nagad'] })
  @IsString()
  @IsIn(['bkash', 'rocket', 'nagad'])
  paymentMethod!: string;

  @ApiProperty({ example: '017XXXXXXXX' })
  @IsString()
  @IsNotEmpty()
  senderMobile!: string;
}
