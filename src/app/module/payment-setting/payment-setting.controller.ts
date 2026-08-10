import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { CreatePaymentSettingDto } from './dto/create-payment-setting.dto';
import { UpdatePaymentSettingDto } from './dto/update-payment-setting.dto';
import { PaymentSettingService } from './payment-setting.service';

@ApiTags('payment-setting')
@Controller('payment-setting')
export class PaymentSettingController {
  constructor(private readonly paymentSettingService: PaymentSettingService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new payment setting' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.CREATED)
  async createPaymentSetting(
    @Body() createPaymentSettingDto: CreatePaymentSettingDto,
  ) {
    const result = await this.paymentSettingService.createPaymentSetting(
      createPaymentSettingDto,
    );

    return {
      message: 'Payment setting created successfully',
      data: result,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all payment settings' })
  @ApiQuery({
    name: 'searchTerm',
    required: false,
  })
  @ApiQuery({
    name: 'bkashMerchantNumber',
    required: false,
  })
  @ApiQuery({
    name: 'status',
    required: false,
  })
  @ApiQuery({
    name: 'page',
    required: false,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
  })
  @ApiQuery({
    name: 'sortOrder',
    required: false,
  })
  @HttpCode(HttpStatus.OK)
  async getAllPaymentSettings(@Req() req: Request) {
    const filters = pick(req.query, [
      'searchTerm',
      'bkashMerchantNumber',
      'bkashAgentNumber',
      'rocketAgentNumber',
      'nagadNumber',
      'status',
    ]);
    const options = pick(req.query, ['page', 'limit', 'sortBy', 'sortOrder']);
    const result = await this.paymentSettingService.getAllPaymentSettings(
      filters,
      options,
    );
    return {
      message: 'Payment settings retrieved successfully',
      meta: result.meta,
      data: result.data,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single payment setting by ID' })
  @HttpCode(HttpStatus.OK)
  async getSinglePaymentSetting(@Param('id') id: string) {
    const result = await this.paymentSettingService.getSinglePaymentSetting(id);
    return {
      message: 'Payment setting retrieved successfully',
      data: result,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a payment setting by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async updatePaymentSetting(
    @Param('id') id: string,
    @Body() updatePaymentSettingDto: UpdatePaymentSettingDto,
  ) {
    const result = await this.paymentSettingService.updatePaymentSetting(
      id,
      updatePaymentSettingDto,
    );
    return {
      message: 'Payment setting updated successfully',
      data: result,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a payment setting by ID' })
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('admin'))
  @HttpCode(HttpStatus.OK)
  async removePaymentSetting(@Param('id') id: string) {
    const result = await this.paymentSettingService.removePaymentSetting(id);
    return {
      message: 'Payment setting removed successfully',
      data: result,
    };
  }
}
