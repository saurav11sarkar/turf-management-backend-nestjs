import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateContactDto {
  @ApiPropertyOptional({ example: '01518643073' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ example: 'info@turfplay.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'Mirpur-10, Dhaka, Bangladesh' })
  @IsOptional()
  @IsString()
  location!: string;

  @ApiPropertyOptional({ example: '24 hours' })
  @IsOptional()
  @IsString()
  hours!: string;
}
