import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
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
] as const;
export class CreateSlotDto {
  @ApiProperty({
    enum: Day,
    example: Day.MONDAY,
    description: 'Select the day of the week',
  })
  @IsEnum(Day)
  day!: Day;

  @ApiProperty({
    enum: SLOT_TIMES,
    example: '08:30 AM - 10:00 AM',
    description: 'Slot time',
  })
  @IsString()
  slotTime!: string;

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
  @Type(() => Boolean)
  available?: boolean;

  @ApiPropertyOptional({
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isBooked?: boolean;

  @ApiPropertyOptional({
    example: 'Morning consultation',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
