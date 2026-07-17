import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max } from 'class-validator';

export class CreateReviewDto {
  @ApiPropertyOptional({ example: '' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ example: '' })
  @IsNumber()
  @Max(5)
  @Type(() => Number)
  rating!: number;

  @ApiPropertyOptional({ type: 'string', format: 'binary' })
  @IsOptional()
  @IsString()
  yourPhoto?: string;

  @ApiPropertyOptional({ type: 'string', format: 'binary' })
  @IsOptional()
  @IsString()
  matchPhoto?: string;

  @ApiPropertyOptional({ example: '' })
  @IsString()
  review!: string;
}
