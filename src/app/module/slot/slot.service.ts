import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { User, UserDocument } from '../user/entities/user.entity';
import { CreateSlotDto, Day, SLOT_TIMES } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { Slot, SlotDocument } from './entities/slot.entity';

const DAY_TO_WEEKDAY_INDEX: Record<Day, number> = {
  [Day.SUNDAY]: 0,
  [Day.MONDAY]: 1,
  [Day.TUESDAY]: 2,
  [Day.WEDNESDAY]: 3,
  [Day.THURSDAY]: 4,
  [Day.FRIDAY]: 5,
  [Day.SATURDAY]: 6,
};

const stripUndefined = <T extends object>(obj: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

const getWeekdayDatesInMonth = (
  year: number,
  month: number,
  day: Day,
): Date[] => {
  const targetWeekday = DAY_TO_WEEKDAY_INDEX[day];
  const dates: Date[] = [];
  const cursor = new Date(Date.UTC(year, month - 1, 1));
  while (cursor.getUTCMonth() === month - 1) {
    if (cursor.getUTCDay() === targetWeekday) dates.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
};

@Injectable()
export class SlotService {
  constructor(
    @InjectModel(Slot.name) private slotModel: Model<SlotDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async createSlot(userId: string, createSlotDto: CreateSlotDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new HttpException('User not found', 404);

    const now = new Date();
    const year = createSlotDto.year ?? now.getUTCFullYear();
    const month = createSlotDto.month ?? now.getUTCMonth() + 1;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { month: _m, year: _y, slotTime, ...slotFields } = createSlotDto;

    const times = slotTime ? [slotTime] : [...SLOT_TIMES];
    const dates = getWeekdayDatesInMonth(year, month, createSlotDto.day);

    const existing = await this.slotModel
      .find({
        user: user._id,
        slotTime: { $in: times },
        date: { $in: dates },
      })
      .select('date slotTime')
      .lean();
    const existingKeys = new Set(
      existing.map((slot) => `${slot.date.getTime()}_${slot.slotTime}`),
    );

    const combosToCreate = dates.flatMap((date) =>
      times
        .filter((time) => !existingKeys.has(`${date.getTime()}_${time}`))
        .map((time) => ({ date, slotTime: time })),
    );

    if (combosToCreate.length === 0)
      throw new HttpException(
        'Slots already exist for this pattern in the selected month',
        409,
      );

    const newSlots = await this.slotModel.insertMany(
      combosToCreate.map(({ date, slotTime: time }) => ({
        ...slotFields,
        date,
        slotTime: time,
        user: user._id,
      })),
    );

    return {
      created: newSlots.length,
      skipped: dates.length * times.length - newSlots.length,
      data: newSlots,
    };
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

  async updateSlot(userId: string, id: string, updateSlotDto: UpdateSlotDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new HttpException('User not found', 404);
    const isExist = await this.slotModel.findById(id);
    if (!isExist) throw new HttpException('not found', 404);
    if (isExist.user.toString() !== user._id.toString())
      throw new HttpException('You are not authorized', 403);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { month: _m, year: _y, ...rest } = updateSlotDto;
    const updateFields = stripUndefined(rest);

    const monthStart = new Date(
      Date.UTC(isExist.date.getUTCFullYear(), isExist.date.getUTCMonth(), 1),
    );
    const monthEnd = new Date(
      Date.UTC(
        isExist.date.getUTCFullYear(),
        isExist.date.getUTCMonth() + 1,
        1,
      ),
    );

    const result = await this.slotModel.updateMany(
      {
        user: user._id,
        day: isExist.day,
        slotTime: isExist.slotTime,
        date: { $gte: monthStart, $lt: monthEnd },
        isBooked: false,
      },
      { $set: updateFields },
    );

    const updatedSlots = await this.slotModel
      .find({
        user: user._id,
        day: updateFields.day ?? isExist.day,
        slotTime: updateFields.slotTime ?? isExist.slotTime,
        date: { $gte: monthStart, $lt: monthEnd },
      })
      .sort({ date: 1 });

    return {
      matched: result.matchedCount,
      modified: result.modifiedCount,
      data: updatedSlots,
    };
  }

  async updateSingleSlot(
    userId: string,
    id: string,
    updateSlotDto: UpdateSlotDto,
  ) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new HttpException('User not found', 404);
    const isExist = await this.slotModel.findById(id);
    if (!isExist) throw new HttpException('not found', 404);
    if (isExist.user.toString() !== user._id.toString())
      throw new HttpException('You are not authorized', 403);
    const result = await this.slotModel.findByIdAndUpdate(
      id,
      stripUndefined(updateSlotDto),
      { new: true },
    );
    if (!result) throw new HttpException('not found', 404);
    return result;
  }

  async deleteSlot(id: string) {
    const result = await this.slotModel.findByIdAndDelete(id);
    if (!result) throw new HttpException('not found', 404);
    return result;
  }
}
