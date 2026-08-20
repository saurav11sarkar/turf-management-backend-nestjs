import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';

export class CreateFeatureDto {
  @ApiPropertyOptional({ example: ['feature1', 'feature2'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  addFeature?: string[];
}
