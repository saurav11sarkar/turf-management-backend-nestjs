import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreatePaymentSettingDto {
  @ApiPropertyOptional({
    description: 'Bkash merchant number',
    example: '017XXXXXXXX',
  })
  @IsOptional()
  @IsString()
  bkashMerchantNumber?: string;

  @ApiPropertyOptional({
    description: 'bKash agent number',
    example: '017XXXXXXXX',
  })
  @IsOptional()
  @IsString()
  bkashAgentNumber?: string;

  @ApiPropertyOptional({
    description: 'Rocket agent number',
    example: '018XXXXXXXX',
  })
  @IsOptional()
  @IsString()
  rocketAgentNumber?: string;

  @ApiPropertyOptional({
    description: 'Nagad number',
    example: '019XXXXXXXX',
  })
  @IsOptional()
  @IsString()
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
