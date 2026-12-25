/**
 * Seed buyer Level Up plans (idempotent by plan name).
 * Run: node src/scripts/seed-level-up-plans.js
 *
 * Starter/Essentials is Free Forever ($0). Momentum and Achievement stay paid.
 * Existing live names are preserved so current subscribers are not orphaned.
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Plan } from "../modules/plan/plan.model.js";

dotenv.config();

const MONGO_URI =
  process.env.MONGODB_URL ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL;

const STARTER_NAME_PATTERN = /essential|starter/i;

const LEVEL_UP_PLANS = [
  {
    name: "Level Up Essentials",
    match: STARTER_NAME_PATTERN,
    description:
      "Start free forever with one career-focused course and one live webinar — no payment, trial, or expiry.",
    price: 0,
    billingCycle: "free",
    sortOrder: 1,
    features: [
      "Access to 1 Course",
      "Access to 1 Webinar",
      "Self-guided program",
      "Free forever",
    ],
    entitlements: {
      maxCourses: 1,
      maxWebinars: 1,
      quotaPeriod: "lifetime",
      checkInDurationMinutes: 0,
      checkInsPerPeriod: 0,
      checkInQuotaPeriod: null,
    },
  },
  {
    name: "Level Up Momentum",
    match: /momentum/i,
    description: "Receive ongoing coaching, mentorship, and monthly accountability.",
    price: 79,
    billingCycle: "monthly",
    sortOrder: 2,
    recommended: true,
    features: [
      "Access to 1 Course per month",
      "Access to 2 Webinars per month",
      "One 15-minute Momentum Check In per month",
    ],
    entitlements: {
      maxCourses: 1,
      maxWebinars: 2,
      quotaPeriod: "month",
      checkInDurationMinutes: 15,
      checkInsPerPeriod: 1,
      checkInQuotaPeriod: "month",
    },
  },
  {
    name: "Level Up Achievement",
    match: /achievement/i,
    description:
      "Commit to year-round development with long-term strategy, consistent support, and measurable progress.",
    price: 999,
    billingCycle: "annual",
    sortOrder: 3,
    features: [
      "Access to 6 Courses per year",
      "Access to 12 Webinars per year",
      "One 30-minute Monthly Achievement Check In per month",
    ],
    entitlements: {
      maxCourses: 6,
      maxWebinars: 12,
      quotaPeriod: "year",
      checkInDurationMinutes: 30,
      checkInsPerPeriod: 1,
      checkInQuotaPeriod: "month",
    },
  },
];

const findExistingPlan = async (plan) => {
  const byExactName = await Plan.findOne({ name: plan.name, isDeleted: false });
  if (byExactName) return byExactName;
  return Plan.findOne({
    isDeleted: false,
    name: { $regex: plan.match },
  });
};

const seed = async () => {
  if (!MONGO_URI) {
    console.error("Set MONGODB_URL in backend-vernita/.env (or MONGO_URI / DATABASE_URL).");
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI);

  const keptIds = [];

  for (const plan of LEVEL_UP_PLANS) {
    const existing = await findExistingPlan(plan);
    const payload = {
      description: plan.description,
      price: plan.price,
      billingCycle: plan.billingCycle,
      sortOrder: plan.sortOrder,
      features: plan.features,
      entitlements: plan.entitlements,
      recommended: Boolean(plan.recommended),
      isActive: true,
      currency: "USD",
    };

    if (existing) {
      Object.assign(existing, payload);
      await existing.save();
      keptIds.push(existing._id);
      console.log(
        `Updated plan: ${existing.name} → $${plan.price} ${plan.billingCycle}`
      );
    } else {
      const created = await Plan.create({
        name: plan.name,
        ...payload,
      });
      keptIds.push(created._id);
      console.log(`Created plan: ${created.name}`);
    }
  }

  const deactivated = await Plan.updateMany(
    {
      isDeleted: false,
      _id: { $nin: keptIds },
    },
    { $set: { isActive: false, recommended: false } }
  );
  console.log(`Deactivated obsolete plans: ${deactivated.modifiedCount}`);

  await mongoose.disconnect();
  console.log("Level Up plans seed complete.");
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
