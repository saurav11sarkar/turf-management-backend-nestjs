import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';

const BANGLADESH_MOBILE_PATTERN = /^01[3-9]\d{8}$/;

export class CreatePaymentSettingDto {
  @ApiPropertyOptional({
    description: 'Bkash merchant number',
    example: '01712345678',
  })
  @IsOptional()
  @IsString()
  bkashMerchantNumber?: string;

  @ApiPropertyOptional({
    description: 'bKash agent number',
    example: '017XXXXXXXX',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== '')
  @IsString()
  @Matches(BANGLADESH_MOBILE_PATTERN, {
    message: 'bKash agent number must be a valid Bangladeshi mobile number',
  })
  bkashAgentNumber?: string;

  @ApiPropertyOptional({
    description: 'Rocket agent number',
    example: '01812345678',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== '')
  @IsString()
  @Matches(BANGLADESH_MOBILE_PATTERN, {
    message: 'Rocket agent number must be a valid Bangladeshi mobile number',
  })
  rocketAgentNumber?: string;

  @ApiPropertyOptional({
    description: 'Nagad number',
    example: '01912345678',
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== '')
  @IsString()
  @Matches(BANGLADESH_MOBILE_PATTERN, {
    message: 'Nagad number must be a valid Bangladeshi mobile number',
  })
  nagadNumber?: string;

  @ApiPropertyOptional({
    description: 'Minimum booking amount',
    example: 500,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minimumBookingAmount?: number;

  @ApiPropertyOptional({
    description: 'Status of the payment setting',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  status?: boolean;
}
