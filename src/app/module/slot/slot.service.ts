import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { User, UserDocument } from '../user/entities/user.entity';
import { CreateSlotDto } from './dto/create-slot.dto';
import { Slot, SlotDocument } from './entities/slot.entity';

@Injectable()
export class SlotService {
  constructor(
    @InjectModel(Slot.name) private slotModel: Model<SlotDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async createSlot(userId: string, createSlotDto: CreateSlotDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new HttpException('User not found', 404);
    const slot = await this.slotModel
      .findOne({
        user: user._id,
        day: createSlotDto.day,
        slotTime: createSlotDto.slotTime,
      })
      .exec();
    if (slot) throw new HttpException('Slot already exists', 409);
    const newSlot = await this.slotModel.create({
      ...createSlotDto,
      user: user._id,
    });
    return newSlot;
  }

  async getAllSlots(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, ['day', 'slotTime']);

    const [total, slots] = await Promise.all([
      this.slotModel.countDocuments(whereConditions),
      this.slotModel
        .find(whereConditions)
        .skip(skip)
        .limit(limit)
        .sort({ [sortBy]: sortOrder }),
      // .populate('user', 'fullName email phoneNumber profilePicture address'),
    ]);

    return {
      meta: {
        page,
        limit,
        total,
      },
      data: slots,
    };
  }

  async getSingleSlot(id: string) {
    const result = await this.slotModel.findById(id).exec();
    if (!result) throw new HttpException('Slot is not found', 404);
    return result;
  }

  async updateSlot(userId: string, id: string, updateSlotDto: CreateSlotDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new HttpException('User not found', 404);
    const isExist = await this.slotModel.findById(id);
    if (!isExist) throw new HttpException('not found', 404);
    if (isExist.user.toString() !== user._id.toString())
      throw new HttpException('You are not authorized', 403);
    const result = await this.slotModel.findByIdAndUpdate(id, updateSlotDto, {
      new: true,
    });
    return result;
  }

  async deleteSlot(id: string) {
    const result = await this.slotModel.findByIdAndDelete(id);
    if (!result) throw new HttpException('not found', 404);
    return result;
  }
}
