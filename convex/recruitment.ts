import {
  mutationGeneric, queryGeneric,
  type DataModelFromSchemaDefinition, type MutationBuilder, type QueryBuilder,
  type GenericMutationCtx, type Auth,
} from "convex/server";
import { ConvexError, v, type GenericId } from "convex/values";
import type schema from "./schema";

type Model = DataModelFromSchemaDefinition<typeof schema>;
const mutation: MutationBuilder<Model, "public"> = mutationGeneric;
const query: QueryBuilder<Model, "public"> = queryGeneric;
const fail = (code: string): never => { throw new ConvexError(code); };

async function researcher(auth: Auth) {
  const identity = await auth.getUserIdentity();
  const allowed: unknown = JSON.parse(process.env.RESEARCHER_TOKEN_IDS ?? "[]");
  if (!identity || !Array.isArray(allowed) || !allowed.includes(identity.tokenIdentifier)) {
    fail("FORBIDDEN");
  }
}

function contact(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("INVALID_EMAIL");
  if (process.env.RECRUITMENT_TEST_ONLY === "true" && !email.endsWith("@example.test")) fail("TEST_EMAIL_REQUIRED");
  return email;
}

async function limit(ctx: GenericMutationCtx<Model>) {
  const ip = (await ctx.meta.getRequestMetadata()).ip;
  const expires = (Math.floor(Date.now() / 600_000) + 1) * 600_000;
  const old = await ctx.db.query("rateLimits").withIndex("by_expiry", q => q.lte("expires", Date.now())).take(10);
  for (const entry of old) await ctx.db.delete("rateLimits", entry._id);
  const bytes = new TextEncoder().encode(JSON.stringify([process.env.RATE_LIMIT_SALT ?? "", ip, expires]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  const row = await ctx.db.query("rateLimits").withIndex("by_key", q => q.eq("key", key)).unique();
  if (!row) await ctx.db.insert("rateLimits", { key, expires, count: 1 });
  else if (row.count >= 20) fail("RATE_LIMIT");
  else await ctx.db.patch("rateLimits", row._id, { count: row.count + 1 });
}

async function book(ctx: GenericMutationCtx<Model>, slotId: GenericId<"slots">, email: string) {
  const slot = await ctx.db.get("slots", slotId);
  if (!slot) return fail("SLOT_UNAVAILABLE");
  const existing = await ctx.db.query("bookings").withIndex("by_slot_email", q =>
    q.eq("slotId", slotId).eq("email", email)).unique();
  const confirmation = { startsAt: slot.startsAt };
  if (existing) return confirmation;
  if (!slot.open || slot.startsAt <= Date.now() || slot.remaining < 1) fail("SLOT_UNAVAILABLE");
  await ctx.db.insert("bookings", { slotId, email });
  await ctx.db.patch("slots", slotId, { remaining: slot.remaining - 1 });
  return confirmation;
}

export const availability = query({
  args: {},
  handler: async ctx => (await ctx.db.query("slots")
    .withIndex("by_open_start", q => q.eq("open", true).gt("startsAt", Date.now()))
    .filter(q => q.gt(q.field("remaining"), 0)).take(100))
    .map(({ _id: slotId, startsAt, remaining }) => ({ slotId, startsAt, remaining })),
});

export const reserve = mutation({
  args: { slotId: v.id("slots"), email: v.string() },
  handler: async (ctx, { slotId, email }) => {
    await limit(ctx);
    return book(ctx, slotId, contact(email));
  },
});

export const interest = mutation({
  args: { email: v.string(), preference: v.string() },
  handler: async (ctx, args) => {
    await limit(ctx);
    const email = contact(args.email);
    const preference = args.preference.trim();
    if (!preference || preference.length > 500) fail("INVALID_PREFERENCE");
    const existing = await ctx.db.query("interests").withIndex("by_email", q => q.eq("email", email)).first();
    if (!existing) await ctx.db.insert("interests", { email, preference, confirmed: false });
    return { received: true };
  },
});

export const dashboard = query({
  args: {},
  handler: async ctx => {
    await researcher(ctx.auth);
    const [slots, bookings, interests] = await Promise.all([
      ctx.db.query("slots").withIndex("by_start").order("desc").take(500),
      ctx.db.query("bookings").order("desc").take(500),
      ctx.db.query("interests").order("desc").take(500),
    ]);
    return { slots, bookings, interests };
  },
});

export const createSlot = mutation({
  args: { startsAt: v.number(), capacity: v.number() },
  handler: async (ctx, { startsAt, capacity }) => {
    await researcher(ctx.auth);
    if (!Number.isSafeInteger(startsAt) || startsAt <= Date.now()
      || !Number.isInteger(capacity) || capacity < 1 || capacity > 20) fail("INVALID_SLOT");
    const duplicate = await ctx.db.query("slots").withIndex("by_start", q => q.eq("startsAt", startsAt)).first();
    if (duplicate) fail("DUPLICATE_SLOT");
    return ctx.db.insert("slots", { startsAt, capacity, remaining: capacity, open: true });
  },
});

export const setOpen = mutation({
  args: { slotId: v.id("slots"), open: v.boolean() },
  handler: async (ctx, { slotId, open }) => {
    await researcher(ctx.auth);
    await ctx.db.patch("slots", slotId, { open });
  },
});

export const confirmInterest = mutation({
  args: { interestId: v.id("interests"), slotId: v.id("slots") },
  handler: async (ctx, { interestId, slotId }) => {
    await researcher(ctx.auth);
    const record = await ctx.db.get("interests", interestId);
    if (!record || record.confirmed) return fail("INTEREST_UNAVAILABLE");
    await book(ctx, slotId, record.email);
    await ctx.db.patch("interests", interestId, { confirmed: true });
  },
});

export const cancel = mutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, { bookingId }) => {
    await researcher(ctx.auth);
    const record = await ctx.db.get("bookings", bookingId);
    if (!record) return;
    const slot = await ctx.db.get("slots", record.slotId);
    if (slot) await ctx.db.patch("slots", slot._id, { remaining: slot.remaining + 1 });
    await ctx.db.delete("bookings", bookingId);
  },
});

export const removeInterest = mutation({
  args: { interestId: v.id("interests") },
  handler: async (ctx, { interestId }) => {
    await researcher(ctx.auth);
    await ctx.db.delete("interests", interestId);
  },
});
