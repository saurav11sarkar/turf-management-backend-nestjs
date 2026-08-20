<<<<<<< HEAD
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
=======
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class CreateContactDto {
  @ApiPropertyOptional({ example: '' })
  @IsString()
  fullName!: string;

  @ApiPropertyOptional({ example: '' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '' })
  @IsOptional()
  @IsString()
  phoneNumber!: string;

  @ApiPropertyOptional({ example: '' })
  @IsOptional()
  @IsString()
  message!: string;
}
>>>>>>> bb80e78938f23132c0eeb7a46c28f45825395a09
