import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IFilterParams } from 'src/app/helpers/pick';
import paginationHelper, { IOptions } from 'src/app/helpers/pagenation';
import sendMailer from 'src/app/helpers/sendMailer';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { Payment, PaymentDocument } from './entities/payment.entity';

@Injectable()
export class PaymentService {
  constructor(
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,
  ) {}

  async createPayment(createPaymentDto: CreatePaymentDto) {
    return this.paymentModel.create(createPaymentDto);
  }

  async getAllPayment(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);

    const searchAbleFields = [
      'bookingId',
      'transactionId',
      'useremail',
      'paymentType',
      'status',
    ];

    const { searchTerm, ...filterData } = params;

    const whereConditions: Record<string, unknown> = {};

    if (searchTerm) {
      const searchConditions: Record<string, unknown>[] = searchAbleFields.map(
        (field) => ({
          [field]: { $regex: searchTerm, $options: 'i' },
        }),
      );

      if (Types.ObjectId.isValid(searchTerm)) {
        searchConditions.push({ _id: new Types.ObjectId(searchTerm) });
      }

      whereConditions.$or = searchConditions;
    }

    if (Object.keys(filterData).length) {
      whereConditions.$and = Object.entries(filterData).map(([key, value]) => ({
        [key]: value,
      }));
    }

    const [total, data] = await Promise.all([
      this.paymentModel.countDocuments(whereConditions),
      this.paymentModel
        .find(whereConditions)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return {
      meta: {
        page,
        limit,
        total,
      },
      data,
    };
  }

  async getSinglePayment(id: string) {
    const payment = await this.paymentModel.findById(id);

    if (!payment) {
      throw new HttpException('Payment not found', 404);
    }

    return payment;
  }

  async cancelPayment(id: string) {
    const payment = await this.paymentModel.findById(id);
    if (!payment) {
      throw new HttpException('Payment not found', 404);
    }
    if (payment.status === 'cancelled') {
      throw new HttpException('Payment already cancelled', 400);
    }

    payment.status = 'cancelled';
    await payment.save();

    await sendMailer(
      payment.useremail,
      'Payment Cancelled',
      `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
        <div style="background:#dc2626; padding: 20px; text-align:center;">
          <h2 style="color:#ffffff; margin:0;">Payment Cancelled</h2>
        </div>
        <div style="padding: 24px; color:#111827;">
          <p>Your payment of ৳${payment.amount} has been cancelled.</p>
        </div>
      </div>
      `,
    );

    return payment;
  }

  async deletePayment(id: string) {
    const payment = await this.paymentModel.findByIdAndDelete(id);
    if (!payment) {
      throw new HttpException('Payment not found', 404);
    }
    return payment;
  }
}
