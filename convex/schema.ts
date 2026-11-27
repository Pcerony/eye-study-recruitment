import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  slots: defineTable({
    startsAt: v.number(), capacity: v.number(), remaining: v.number(), open: v.boolean(),
  }).index("by_open_start", ["open", "startsAt"]).index("by_start", ["startsAt"]),
  bookings: defineTable({ slotId: v.id("slots"), email: v.string() })
    .index("by_slot_email", ["slotId", "email"]),
  interests: defineTable({
    email: v.string(), preference: v.string(), confirmed: v.boolean(),
  }).index("by_email", ["email"]),
  rateLimits: defineTable({ key: v.string(), expires: v.number(), count: v.number() })
    .index("by_key", ["key"]).index("by_expiry", ["expires"]),
});
