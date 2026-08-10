export enum Day {
  SUNDAY = 'Sunday',
  MONDAY = 'Monday',
  TUESDAY = 'Tuesday',
  WEDNESDAY = 'Wednesday',
  THURSDAY = 'Thursday',
  FRIDAY = 'Friday',
  SATURDAY = 'Saturday',
}

// Full 24-hour cycle in 90-minute blocks, starting at midnight.
export const SLOT_TIMES = [
  '12:00 AM - 1:30 AM',
  '1:30 AM - 3:00 AM',
  '3:00 AM - 4:30 AM',
  '4:30 AM - 6:00 AM',
  '6:00 AM - 7:30 AM',
  '7:30 AM - 9:00 AM',
  '9:00 AM - 10:30 AM',
  '10:30 AM - 12:00 PM',
  '12:00 PM - 1:30 PM',
  '1:30 PM - 3:00 PM',
  '3:00 PM - 4:30 PM',
  '4:30 PM - 6:00 PM',
  '6:00 PM - 7:30 PM',
  '7:30 PM - 9:00 PM',
  '9:00 PM - 10:30 PM',
  '10:30 PM - 12:00 AM',
] as const;

export type SlotTimeLabel = (typeof SLOT_TIMES)[number];

// Index 0 = Sunday .. 6 = Saturday, matching Date#getUTCDay()
export const WEEKDAY_TO_DAY: Day[] = [
  Day.SUNDAY,
  Day.MONDAY,
  Day.TUESDAY,
  Day.WEDNESDAY,
  Day.THURSDAY,
  Day.FRIDAY,
  Day.SATURDAY,
];

export const DEFAULT_DURATION_MINUTES = 90;
export const DEFAULT_BASE_PRICE = 0;
// Allow customers to plan seasonal and year-end bookings well in advance.
export const MAX_ADVANCE_BOOKING_DAYS = 365;
