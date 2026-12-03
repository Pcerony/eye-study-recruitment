import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { researcherGithubId } from "./users";

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("postStudySurveys")
      .withIndex("by_createdAt")
      .order("desc")
      .collect();
  },
});

const isValidLikert = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;

export const submit = mutation({
  args: {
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
  },
  handler: async (ctx, args) => {
    const scores = [
      args.q1Attractiveness,
      args.q2Completion,
      args.q3Resonance,
      args.q4Clarity,
      args.q6LowerPressure,
      args.q7NaturalFeel,
      args.q8GazeFreedom,
      args.q9Comfort,
    ];
    if (!scores.every(isValidLikert)) {
      throw new Error("Invalid Likert score");
    }
    if (args.q5AttentionFocus.length < 1 || args.q5AttentionFocus.length > 2) {
      throw new Error("Invalid attention focus selection");
    }
    if (!["paper", "screen", "same"].includes(args.q10MediumPreference)) {
      throw new Error("Invalid medium preference");
    }

    const participantId = args.participantId?.trim().slice(0, 64) || undefined;
    const q11Feedback = args.q11Feedback?.trim().slice(0, 1000) || undefined;

    return await ctx.db.insert("postStudySurveys", {
      participantId,
      lang: args.lang,
      q1Attractiveness: args.q1Attractiveness,
      q2Completion: args.q2Completion,
      q3Resonance: args.q3Resonance,
      q4Clarity: args.q4Clarity,
      q5AttentionFocus: args.q5AttentionFocus,
      q6LowerPressure: args.q6LowerPressure,
      q7NaturalFeel: args.q7NaturalFeel,
      q8GazeFreedom: args.q8GazeFreedom,
      q9Comfort: args.q9Comfort,
      q10MediumPreference: args.q10MediumPreference,
      q11Feedback,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { surveyId: v.id("postStudySurveys") },
  handler: async (ctx, { surveyId }) => {
    const id = await getAuthUserId(ctx);
    if (!id || (await ctx.db.get("users", id))?.githubId !== researcherGithubId) {
      throw new Error("FORBIDDEN");
    }
    await ctx.db.delete("postStudySurveys", surveyId);
  },
});
