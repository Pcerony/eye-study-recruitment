import { internalMutationGeneric } from "convex/server";
import { ConvexError, v } from "convex/values";
import { vGithubProfile } from "@convex-dev/auth/methods/github/server";

export const researcherGithubId = "130678515";

export const createUser = internalMutationGeneric({
  args: { method: v.object({ name: v.literal("github"), profile: vGithubProfile }) },
  returns: v.id("users"),
  handler: async ({ db }, { method: { profile } }) => {
    if (profile.id !== researcherGithubId) throw new ConvexError("FORBIDDEN");
    return db.insert("users", { githubId: profile.id });
  },
});
