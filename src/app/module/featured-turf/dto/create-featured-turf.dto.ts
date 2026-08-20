import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateFeaturedTurfDto {
  @ApiPropertyOptional({ example: 'Turf Name' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Turf Location' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ example: '24 Hours' })
  @IsString()
  @IsOptional()
  openHours?: string;

  @ApiPropertyOptional({ example: '5v5, 7v7' })
  @IsString()
  @IsOptional()
  teams?: string;

  @ApiPropertyOptional({ example: 1900 })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  fromPrice?: number;

  // @ApiPropertyOptional({ example: 4.5 })
  // @IsNumber()
  // @IsOptional()
  // @Type(() => Number)
  // averageRating?: number;
}
