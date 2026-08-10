export function calculateBookingFinancials(
  totalAmount: number,
  paidAmount: number,
  slotEnded: boolean,
) {
  const total = Math.max(Number(totalAmount) || 0, 0);
  const collectedRevenue = Math.max(Number(paidAmount) || 0, 0);
  return {
    bookingValue: total,
    collectedRevenue,
    earnedRevenue: slotEnded ? total : collectedRevenue,
    outstandingBalance: Math.max(total - collectedRevenue, 0),
  };
}
