import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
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

const emptyToUndefined = ({ value }: { value: unknown }) =>
  value === '' ? undefined : value;

const emptyToUndefinedNumber = ({ value }: { value: unknown }) =>
  value === '' || value === undefined ? undefined : Number(value);

const emptyToUndefinedBoolean = ({ value }: { value: unknown }) =>
  value === '' || value === undefined
    ? undefined
    : value === 'false'
      ? false
      : Boolean(value);

export class CreateSlotDto {
  @ApiProperty({
    enum: Day,
    example: Day.MONDAY,
    description: 'Select the day of the week',
  })
  @Transform(emptyToUndefined)
  @IsEnum(Day)
  day!: Day;

  @ApiPropertyOptional({
    enum: SLOT_TIMES,
    example: '08:30 AM - 10:00 AM',
    description:
      'Slot time. Leave empty to create every time slot of the day for the whole month.',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  slotTime?: string;

  @ApiPropertyOptional({
    example: 7,
    description:
      'Target month (1-12) to generate this slot for every matching weekday. Defaults to the current month.',
  })
  @IsOptional()
  @Transform(emptyToUndefinedNumber)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional({
    example: 2026,
    description:
      'Target year to generate this slot for. Defaults to the current year.',
  })
  @IsOptional()
  @Transform(emptyToUndefinedNumber)
  @IsInt()
  @Min(2000)
  year?: number;

  @ApiPropertyOptional({
    example: 90,
    default: 90,
    description: 'Duration in minutes',
  })
  @IsOptional()
  @Transform(emptyToUndefinedNumber)
  @IsNumber()
  @Min(1)
  durationMinutes?: number;

  @ApiPropertyOptional({
    example: 1500,
    default: 0,
    description: 'Base consultation price',
  })
  @IsOptional()
  @Transform(emptyToUndefinedNumber)
  @IsNumber()
  @Min(0)
  basePrice?: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
  })
  @IsOptional()
  @Transform(emptyToUndefinedBoolean)
  @IsBoolean()
  available?: boolean;

  @ApiPropertyOptional({
    example: false,
    default: false,
  })
  @IsOptional()
  @Transform(emptyToUndefinedBoolean)
  @IsBoolean()
  isBooked?: boolean;

  @ApiPropertyOptional({
    example: 'Morning consultation',
  })
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString()
  note?: string;
}
