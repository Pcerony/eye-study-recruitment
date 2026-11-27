import { internalMutationGeneric } from "convex/server";
import { v } from "convex/values";

export const seed = internalMutationGeneric({
  args: { startsAt: v.number() },
  handler: async (ctx, { startsAt }) => ctx.db.insert("slots", {
    startsAt, capacity: 1, remaining: 1, open: true,
  }),
});
