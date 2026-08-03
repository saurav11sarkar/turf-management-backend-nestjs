import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';
import { Day, SLOT_TIMES } from '../constants';

export class CreateSlotDto {
  @ApiProperty({
    enum: Day,
    example: Day.MONDAY,
    description: 'Day of the week this rule recurs on, forever',
  })
  @IsEnum(Day)
  day!: Day;

  @ApiPropertyOptional({
    enum: SLOT_TIMES,
    isArray: true,
    description: 'Leave empty to open every slot time of the day',
  })
  @IsOptional()
  @IsIn(SLOT_TIMES, { each: true })
  slotTimes?: string[];

  @ApiPropertyOptional({ example: 90, default: 90 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 2200, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  basePrice?: number;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;
}
