import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsNumber, IsOptional, Min } from 'class-validator';
import { Day, SLOT_TIMES } from '../constants';

export class UpdateSlotDto {
  @ApiPropertyOptional({ enum: Day })
  @IsOptional()
  @IsEnum(Day)
  day?: Day;

  @ApiPropertyOptional({ enum: SLOT_TIMES })
  @IsOptional()
  @IsIn(SLOT_TIMES)
  slotTime?: string;

  @ApiPropertyOptional({ example: 90 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 2200 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  basePrice?: number;
}
