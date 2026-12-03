import { internalMutation, internalQuery } from "./_generated/server";
import { eyeTrackingRunFields } from "./schema";

export const saveRun = internalMutation({
  args: eyeTrackingRunFields,
  handler: async (ctx, run) => {
    const existing = await ctx.db.query("eyeTrackingRuns")
      .withIndex("by_runUuid", q => q.eq("runUuid", run.runUuid))
      .unique();
    if (existing) {
      if (existing.payloadStorageId !== run.payloadStorageId) {
        await ctx.storage.delete(run.payloadStorageId);
      }
      return { status: "duplicate" as const, id: existing._id };
    }
    const id = await ctx.db.insert("eyeTrackingRuns", run);
    return { status: "inserted" as const, id };
  },
});

// Participant metadata stays off the unauthenticated public API.
export const listRuns = internalQuery({
  args: {},
  handler: async ctx => ctx.db.query("eyeTrackingRuns").order("desc").take(50),
});
