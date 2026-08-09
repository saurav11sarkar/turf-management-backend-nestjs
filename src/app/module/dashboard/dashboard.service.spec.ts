import { calculateBookingFinancials } from './dashboard.calculations';

describe('dashboard booking financials', () => {
  it('recognizes only the deposit before the slot ends', () => {
    expect(calculateBookingFinancials(2500, 500, false)).toEqual({
      bookingValue: 2500,
      collectedRevenue: 500,
      earnedRevenue: 500,
      outstandingBalance: 2000,
    });
  });

  it('recognizes the full uncancelled booking value after the slot ends', () => {
    expect(calculateBookingFinancials(2500, 500, true)).toEqual({
      bookingValue: 2500,
      collectedRevenue: 500,
      earnedRevenue: 2500,
      outstandingBalance: 2000,
    });
  });

  it('never reports a negative outstanding balance', () => {
    expect(calculateBookingFinancials(2500, 2700, true)).toEqual({
      bookingValue: 2500,
      collectedRevenue: 2700,
      earnedRevenue: 2500,
      outstandingBalance: 0,
    });
  });
});
