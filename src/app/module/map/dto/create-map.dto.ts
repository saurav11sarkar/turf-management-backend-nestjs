import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class CreateMapDto {
  @ApiPropertyOptional({ example: '' })
  @IsString()
  name!: string;
}
