import { HttpException } from '@nestjs/common';
import { Day, MAX_ADVANCE_BOOKING_DAYS, WEEKDAY_TO_DAY } from '../constants';

// Bangladesh runs UTC+6 year-round (no DST). Change this single constant to
// adapt the whole slot system to another fixed-offset timezone.
const LOCAL_UTC_OFFSET_MS = 6 * 60 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, '0');

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface ParsedDate {
  dateKey: string;
  date: Date; // UTC-midnight Date representing the calendar day
  weekday: number; // 0 = Sunday .. 6 = Saturday
  day: Day;
}

export const localNow = (): Date => new Date(Date.now() + LOCAL_UTC_OFFSET_MS);

export const todayDateKey = (): string => {
  const now = localNow();
  return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
};

export const currentLocalMinutes = (): number => {
  const now = localNow();
  return now.getUTCHours() * 60 + now.getUTCMinutes();
};

export const formatDateKey = (date: Date): string =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const parseDateKey = (dateKey: string): ParsedDate => {
  if (!DATE_KEY_PATTERN.test(dateKey)) {
    throw new HttpException('date must be in YYYY-MM-DD format', 400);
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new HttpException('Invalid calendar date', 400);
  }
  const weekday = date.getUTCDay();
  return { dateKey, date, weekday, day: WEEKDAY_TO_DAY[weekday] };
};

export const isDateKeyPast = (dateKey: string): boolean =>
  dateKey < todayDateKey();

export const isDateKeyBeyondAdvanceWindow = (
  dateKey: string,
  maxDays: number = MAX_ADVANCE_BOOKING_DAYS,
): boolean => {
  const { date } = parseDateKey(dateKey);
  const now = localNow();
  const limit = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + maxDays,
    ),
  );
  return date.getTime() > limit.getTime();
};

export const parseSlotStartMinutes = (slotTime: string): number => {
  const start = slotTime.split('-')[0]?.trim();
  const match = start?.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  const [, hh, mm, meridiem] = match;
  let hours = Number(hh) % 12;
  if (meridiem.toUpperCase() === 'PM') hours += 12;
  return hours * 60 + Number(mm);
};

export const isSlotTimeInPast = (
  dateKey: string,
  slotTime: string,
): boolean => {
  if (dateKey !== todayDateKey()) return isDateKeyPast(dateKey);
  return parseSlotStartMinutes(slotTime) <= currentLocalMinutes();
};
