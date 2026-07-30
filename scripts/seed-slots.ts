/**
 * One-time seed script: creates the weekly Slot rows for every day of the week,
 * using the price tiers from the reference UI (12AM-7:30AM / 7:30AM-4:30PM / 4:30PM-10:30PM / 10:30PM-12AM).
 *
 * Adjust PRICE_TIERS below before running if your real prices differ.
 *
 * Run with:  npx ts-node -T scripts/seed-slots.ts
 */
import mongoose from 'mongoose';
import config from '../src/app/config';
import { Day, SLOT_TIMES } from '../src/app/module/slot/constants';
import { Slot, SlotSchema } from '../src/app/module/slot/entities/slot.entity';
import { User, UserSchema } from '../src/app/module/user/entities/user.entity';

const DURATION_MINUTES = 90;

// [fromIndex, toIndex] inclusive, indices into SLOT_TIMES (0-based), price in tk
const PRICE_TIERS: Array<{ from: number; to: number; price: number }> = [
  { from: 0, to: 4, price: 1900 }, // 12:00 AM - 7:30 AM
  { from: 5, to: 10, price: 2200 }, // 7:30 AM - 4:30 PM
  { from: 11, to: 14, price: 2700 }, // 4:30 PM - 10:30 PM
  { from: 15, to: 15, price: 2600 }, // 10:30 PM - 12:00 AM
];

const priceForSlotTime = (index: number): number => {
  const tier = PRICE_TIERS.find((t) => index >= t.from && index <= t.to);
  return tier?.price ?? 0;
};

async function run() {
  await mongoose.connect(config.mongoUri);
  console.log(`Connected to ${config.mongoUri.split('@').pop()}`);

  const UserModel = mongoose.model(User.name, UserSchema);
  const SlotModel = mongoose.model(Slot.name, SlotSchema);

  const admin = await UserModel.findOne({ role: 'admin' }).sort({
    createdAt: 1,
  });
  if (!admin) {
    console.error(
      'No admin user found. Create an admin account first, then re-run this script.',
    );
    await mongoose.disconnect();
    process.exit(1);
  }
  console.log(`Using admin: ${admin.email} (${admin._id.toString()})`);

  const ops = Object.values(Day).flatMap((day) =>
    SLOT_TIMES.map((slotTime, index) => ({
      updateOne: {
        filter: { day, slotTime },
        update: {
          $setOnInsert: {
            day,
            slotTime,
            user: admin._id,
            durationMinutes: DURATION_MINUTES,
            basePrice: priceForSlotTime(index),
          },
        },
        upsert: true,
      },
    })),
  );

  const result = await SlotModel.bulkWrite(ops);
  console.log(
    `Done. Inserted ${result.upsertedCount} new slot(s), ${
      ops.length - result.upsertedCount
    } already existed and were left untouched.`,
  );

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
