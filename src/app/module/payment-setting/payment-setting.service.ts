import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { CreatePaymentSettingDto } from './dto/create-payment-setting.dto';
import { UpdatePaymentSettingDto } from './dto/update-payment-setting.dto';
import {
  PaymentSetting,
  PaymentSettingDocument,
} from './entities/payment-setting.entity';

@Injectable()
export class PaymentSettingService {
  constructor(
    @InjectModel(PaymentSetting.name)
    private readonly paymentSettingModel: Model<PaymentSettingDocument>,
  ) {}

  async createPaymentSetting(createPaymentSettingDto: CreatePaymentSettingDto) {
    const result = await this.paymentSettingModel.create(
      createPaymentSettingDto,
    );
    return result;
  }

  async getAllPaymentSettings(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, [
      'bkashMerchantNumber',
      'bkashAgentNumber',
      'rocketAgentNumber',
      'nagadNumber',
    ]);

    const result = await this.paymentSettingModel
      .find(whereConditions)
      .skip(skip)
      .limit(limit)
      .sort({ [sortBy]: sortOrder });

    const total =
      await this.paymentSettingModel.countDocuments(whereConditions);

    return { data: result, meta: { page, limit, total } };
  }

  async getSinglePaymentSetting(id: string) {
    const result = await this.paymentSettingModel.findById(id);
    if (!result) {
      throw new HttpException(`Payment setting not found`, 404);
    }
    return result;
  }

  async updatePaymentSetting(
    id: string,
    updatePaymentSettingDto: UpdatePaymentSettingDto,
  ) {
    const result = await this.paymentSettingModel.findByIdAndUpdate(
      id,
      updatePaymentSettingDto,
      { new: true },
    );
    if (!result) {
      throw new HttpException(`Payment setting not found`, 404);
    }
    return result;
  }

  async removePaymentSetting(id: string) {
    const result = await this.paymentSettingModel.findByIdAndDelete(id);
    if (!result) {
      throw new HttpException(`Payment setting not found`, 404);
    }
    return result;
  }
}
