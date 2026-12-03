import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const eyeTrackingRunFields = {
  runUuid: v.string(),
  sessionUuid: v.string(),
  participantLabel: v.string(),
  mode: v.string(),
  roundIndex: v.optional(v.number()),
  plant: v.optional(v.string()),
  designVersion: v.optional(v.string()),
  imageId: v.optional(v.string()),
  startedAt: v.string(),
  endedAt: v.string(),
  duration: v.number(),
  pointCount: v.number(),
  calibrationQuality: v.optional(v.any()),
  payloadStorageId: v.id("_storage"),
  createdAt: v.number(),
};

export default defineSchema({
  users: defineTable({ githubId: v.string() }),
  slots: defineTable({
    startsAt: v.number(), capacity: v.number(), remaining: v.number(), open: v.boolean(),
  }).index("by_open_start", ["open", "startsAt"]).index("by_start", ["startsAt"]),
  bookings: defineTable({ slotId: v.id("slots"), email: v.string(), name: v.optional(v.string()), referrer: v.optional(v.string()), note: v.optional(v.string()) })
    .index("by_slot_email", ["slotId", "email"]),
  interests: defineTable({
    email: v.string(), preference: v.string(), confirmed: v.boolean(),
  }).index("by_email", ["email"]),
  rateLimits: defineTable({ key: v.string(), expires: v.number(), count: v.number() })
    .index("by_key", ["key"]).index("by_expiry", ["expires"]),
  eyeTrackingRuns: defineTable(eyeTrackingRunFields)
    .index("by_runUuid", ["runUuid"]).index("by_sessionUuid", ["sessionUuid"]),
  postStudySurveys: defineTable({
    participantId: v.optional(v.string()),
    lang: v.string(),
    q1Attractiveness: v.number(),
    q2Completion: v.number(),
    q3Resonance: v.number(),
    q4Clarity: v.number(),
    q5AttentionFocus: v.array(v.string()),
    q6LowerPressure: v.number(),
    q7NaturalFeel: v.number(),
    q8GazeFreedom: v.number(),
    q9Comfort: v.number(),
    q10MediumPreference: v.string(),
    q11Feedback: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),
});
