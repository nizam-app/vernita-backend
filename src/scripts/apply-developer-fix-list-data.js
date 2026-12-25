/**
 * Apply buyer Developer Fix List content updates (idempotent where possible).
 * Run from backend-vernita: node src/scripts/apply-developer-fix-list-data.js
 *
 * Requires MONGODB_URL in .env (same as the API), or MONGO_URI / DATABASE_URL
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Course } from "../modules/course/course.model.js";
import { Webinar } from "../modules/webinar/webinar.model.js";
import { Plan } from "../modules/plan/plan.model.js";

dotenv.config();

const MONGO_URI =
  process.env.MONGODB_URL ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL;

const COURSE_PRICE_UPDATES = [
  { pattern: /executive presence/i, price: 9.99, featured: true },
  { pattern: /ai prompting/i, price: 9.99, featured: true },
];

const PERSONAL_BRANDING_WEBINAR = {
  title: "Introduction to Personal Branding for Career Growth",
  description:
    "Learn how to shape your professional story, visibility, and credibility so the right opportunities find you.",
  category: "Career Development",
  scheduledAt: new Date("2027-03-06T01:00:00.000Z"), // Mar 5, 2027 7:00 PM US Central (CST)
  durationMinutes: 60,
  timezone: "America/Chicago",
  price: 9.99,
  currency: "USD",
  isPaid: true,
  status: "upcoming",
  isPublished: true,
  maxSeats: 100,
  speaker: {
    name: "Vernita Thornton",
    title: "Career Coach",
    bio: "",
  },
};

const KEEP_WEBINAR_TITLE = PERSONAL_BRANDING_WEBINAR.title;

async function updateCoursePrices() {
  for (const rule of COURSE_PRICE_UPDATES) {
    const courses = await Course.find({
      isDeleted: false,
      title: { $regex: rule.pattern },
    });
    for (const course of courses) {
      course.price = rule.price;
      course.currency = "USD";
      course.accessType = "paid";
      if (rule.featured) course.isFeatured = true;
      await course.save();
      console.log(`Course price updated: ${course.title} → $${rule.price} USD`);
    }
    if (courses.length === 0) {
      console.warn(`No course matched ${rule.pattern}`);
    }
  }

  const otherPaid = await Course.find({
    isDeleted: false,
    accessType: "paid",
    currency: { $ne: "USD" },
  });
  for (const course of otherPaid) {
    course.currency = "USD";
    await course.save();
    console.log(`Course currency set to USD: ${course.title}`);
  }
}

async function unpublishLeftoverWebinars() {
  const leftovers = await Webinar.find({
    isDeleted: false,
    isPublished: true,
    title: { $ne: KEEP_WEBINAR_TITLE },
    $or: [
      { title: { $regex: /test/i } },
      { title: { $regex: /^demo\b/i } },
      { title: { $regex: /self care/i } },
      { title: { $regex: /intro to personal branding/i } },
      { "speaker.name": { $regex: /nadim|nadia/i } },
      { price: 100 },
      {
        scheduledAt: {
          $gte: new Date("2026-05-01T00:00:00.000Z"),
          $lt: new Date("2026-06-01T00:00:00.000Z"),
        },
      },
    ],
  });

  for (const webinar of leftovers) {
    webinar.isPublished = false;
    webinar.status = "draft";
    await webinar.save();
    console.log(`Unpublished leftover webinar: ${webinar.title}`);
  }
  if (leftovers.length === 0) {
    console.log("No leftover published webinars matched cleanup rules.");
  }
}

async function ensurePersonalBrandingWebinar() {
  const existing = await Webinar.findOne({
    isDeleted: false,
    title: PERSONAL_BRANDING_WEBINAR.title,
  });
  if (existing) {
    Object.assign(existing, PERSONAL_BRANDING_WEBINAR);
    existing.publishedAt = existing.publishedAt || new Date();
    await existing.save();
    console.log(`Updated webinar: ${existing.title}`);
    return;
  }
  await Webinar.create({
    ...PERSONAL_BRANDING_WEBINAR,
    publishedAt: new Date(),
  });
  console.log(`Created webinar: ${PERSONAL_BRANDING_WEBINAR.title}`);
}

async function stripEssentialsNoMeetingCopy() {
  const plans = await Plan.find({
    isDeleted: false,
    name: { $regex: /essential|starter/i },
  });
  for (const plan of plans) {
    const before = plan.features?.length ?? 0;
    plan.features = (plan.features || []).filter(
      (line) => !/no private meeting/i.test(String(line))
    );
    plan.currency = "USD";
    if (plan.features.length !== before) {
      await plan.save();
      console.log(`Plan features cleaned: ${plan.name}`);
    } else {
      await plan.save();
    }
  }
}

async function main() {
  if (!MONGO_URI) {
    console.error("Set MONGODB_URL in backend-vernita/.env (or MONGO_URI / DATABASE_URL).");
    process.exit(1);
  }
  await mongoose.connect(MONGO_URI);
  await updateCoursePrices();
  await unpublishLeftoverWebinars();
  await ensurePersonalBrandingWebinar();
  await stripEssentialsNoMeetingCopy();
  await mongoose.disconnect();
  console.log("Developer Fix List data script complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
