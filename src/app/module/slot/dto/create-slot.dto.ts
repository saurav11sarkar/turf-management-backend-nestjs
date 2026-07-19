import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
export enum Day {
  MONDAY = 'Monday',
  TUESDAY = 'Tuesday',
  WEDNESDAY = 'Wednesday',
  THURSDAY = 'Thursday',
  FRIDAY = 'Friday',
  SATURDAY = 'Saturday',
  SUNDAY = 'Sunday',
}
export const SLOT_TIMES = [
  '07:00 AM - 08:30 AM',
  '08:30 AM - 10:00 AM',
  '10:00 AM - 11:30 AM',
  '11:30 AM - 01:00 PM',
  '01:00 PM - 02:30 PM',
  '02:30 PM - 04:00 PM',
  '04:00 PM - 05:30 PM',
  '05:30 PM - 07:00 PM',
  '07:00 PM - 08:30 PM',
  '08:30 PM - 10:00 PM',
  '10:00 PM - 11:30 PM',
  '11:30 PM - 01:00 AM',
] as const;
export class CreateSlotDto {
  @ApiProperty({
    enum: Day,
    example: Day.MONDAY,
    description: 'Select the day of the week',
  })
  @IsEnum(Day)
  day!: Day;

  @ApiPropertyOptional({
    enum: SLOT_TIMES,
    example: '08:30 AM - 10:00 AM',
    description:
      'Slot time. Leave empty to create every time slot of the day for the whole month.',
  })
  @IsOptional()
  @IsString()
  slotTime?: string;

  @ApiPropertyOptional({
    example: 7,
    description:
      'Target month (1-12) to generate this slot for every matching weekday. Defaults to the current month.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  @Type(() => Number)
  month?: number;

  @ApiPropertyOptional({
    example: 2026,
    description:
      'Target year to generate this slot for. Defaults to the current year.',
  })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Type(() => Number)
  year?: number;

  @ApiPropertyOptional({
    example: 90,
    default: 90,
    description: 'Duration in minutes',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  durationMinutes?: number;

  @ApiPropertyOptional({
    example: 1500,
    default: 0,
    description: 'Base consultation price',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  basePrice?: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => (value === 'false' ? false : Boolean(value)))
  available?: boolean;

  @ApiPropertyOptional({
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => (value === 'false' ? false : Boolean(value)))
  isBooked?: boolean;

  @ApiPropertyOptional({
    example: 'Morning consultation',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
