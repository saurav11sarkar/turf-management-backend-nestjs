import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateContactDto {
  @ApiPropertyOptional({ example: '' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ example: '' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '' })
  @IsOptional()
  @IsString()
  location!: string;

  @ApiPropertyOptional({ example: '' })
  @IsOptional()
  @IsString()
  hours!: string;
}
