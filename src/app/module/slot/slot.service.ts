import { HttpException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import buildWhereConditions from '../../helpers/buildWhereConditions';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { IFilterParams } from '../../helpers/pick';
import { Booking, BookingDocument } from '../booking/entities/booking.entity';
import { SLOT_TIMES } from './constants';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { Slot, SlotDocument } from './entities/slot.entity';
import {
  isDateKeyPast,
  isSlotTimeInPast,
  parseDateKey,
} from './helpers/date.helper';

const SLOT_ORDER = new Map<string, number>(
  SLOT_TIMES.map((time, index) => [time, index]),
);

const stripUndefined = <T extends object>(obj: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

@Injectable()
export class SlotService {
  constructor(
    @InjectModel(Slot.name) private slotModel: Model<SlotDocument>,
    @InjectModel(Booking.name) private bookingModel: Model<BookingDocument>,
  ) {}

  // ---------- Admin: manage the weekly rules ----------

  async createSlot(userId: string, dto: CreateSlotDto) {
    const times = dto.slotTimes?.length ? dto.slotTimes : [...SLOT_TIMES];

    await this.slotModel.bulkWrite(
      times.map((slotTime) => ({
        updateOne: {
          filter: { day: dto.day, slotTime },
          update: {
            $set: {
              user: new Types.ObjectId(userId),
              durationMinutes: dto.durationMinutes ?? 90,
              basePrice: dto.basePrice ?? 0,
              capacity: dto.capacity ?? 1,
            },
          },
          upsert: true,
        },
      })),
    );

    const data = await this.slotModel
      .find({ day: dto.day, slotTime: { $in: times } })
      .sort({ slotTime: 1 });

    return { day: dto.day, count: data.length, data };
  }

  async listSlots(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereConditions = buildWhereConditions(params, ['day', 'slotTime']);
    const [total, data] = await Promise.all([
      this.slotModel.countDocuments(whereConditions),
      this.slotModel
        .find(whereConditions)
        .skip(skip)
        .limit(limit)
        .sort({ [sortBy]: sortOrder }),
    ]);
    return { meta: { page, limit, total }, data };
  }

  async updateSlot(id: string, dto: UpdateSlotDto) {
    try {
      const result = await this.slotModel.findByIdAndUpdate(
        id,
        stripUndefined(dto),
        { new: true, runValidators: true },
      );
      if (!result) throw new HttpException('Slot not found', 404);
      return result;
    } catch (err: unknown) {
      if ((err as { code?: number }).code === 11000) {
        throw new HttpException(
          'A slot already exists for that day/slotTime',
          409,
        );
      }
      throw err;
    }
  }

  async deleteSlot(id: string) {
    const result = await this.slotModel.findByIdAndDelete(id);
    if (!result) throw new HttpException('Slot not found', 404);
    return result;
  }

  // ---------- Used internally by the booking flow ----------

  async resolveSlotForBooking(dateKey: string, slotTime: string) {
    const { day } = parseDateKey(dateKey);
    return this.slotModel.findOne({ day, slotTime }).lean();
  }

  // ---------- Public: what the website shows for a chosen date ----------

  async getAvailability(
    dateKey: string,
    options: {
      onlyAvailable?: boolean;
      search?: string;
      status?: 'available' | 'booked' | 'past';
    } = {},
  ) {
    const { onlyAvailable = false, search, status } = options;
    const { day, date } = parseDateKey(dateKey);

    const [rules, bookings] = await Promise.all([
      this.slotModel.find({ day }).lean(),
      this.bookingModel
        .find({ date, isBooked: true })
        .select('slotTime')
        .lean(),
    ]);

    const bookedCounts = bookings.reduce<Record<string, number>>(
      (counts, booking) => {
        counts[booking.slotTime] = (counts[booking.slotTime] ?? 0) + 1;
        return counts;
      },
      {},
    );
    const past = isDateKeyPast(dateKey);

    const result = rules
      .map((rule) => {
        const capacity = rule.capacity ?? 1;
        const bookedCount = bookedCounts[rule.slotTime] ?? 0;
        const isPast = past || isSlotTimeInPast(dateKey, rule.slotTime);
        const remainingCapacity = Math.max(capacity - bookedCount, 0);

        // Past slots must look fully booked to every client, even when nobody
        // actually booked them. Keep bookedCount unchanged so reporting still
        // reflects real bookings rather than time-based unavailability.
        const spotsLeft = isPast ? 0 : remainingCapacity;
        const isBooked = isPast || spotsLeft === 0;
        const reason: 'available' | 'booked' = isBooked
          ? 'booked'
          : 'available';

        return {
          id: `${dateKey}__${rule.slotTime}`,
          slotTime: rule.slotTime,
          durationMinutes: rule.durationMinutes,
          basePrice: rule.basePrice,
          capacity,
          bookedCount,
          spotsLeft,
          available: reason === 'available',
          isBooked,
          isPast,
          reason,
        };
      })
      .sort(
        (a, b) =>
          (SLOT_ORDER.get(a.slotTime) ?? 0) - (SLOT_ORDER.get(b.slotTime) ?? 0),
      );

    let filtered = result;
    if (onlyAvailable) filtered = filtered.filter((s) => s.available);
    if (status === 'past') filtered = filtered.filter((s) => s.isPast);
    else if (status) filtered = filtered.filter((s) => s.reason === status);
    if (search) {
      const term = search.trim().toLowerCase();
      filtered = filtered.filter((s) =>
        s.slotTime.toLowerCase().includes(term),
      );
    }

    return {
      date: dateKey,
      day,
      totalSlots: result.length,
      availableSlots: result.filter((s) => s.available).length,
      bookedSlots: result.filter((s) => s.isBooked).length,
      totalCapacity: result.reduce((sum, slot) => sum + slot.capacity, 0),
      bookedBookings: result.reduce((sum, slot) => sum + slot.bookedCount, 0),
      availableSpots: result.reduce((sum, slot) => sum + slot.spotsLeft, 0),
      slots: filtered,
    };
  }
}
