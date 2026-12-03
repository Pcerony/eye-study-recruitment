import {
  internalActionGeneric, internalMutationGeneric, mutationGeneric, queryGeneric,
  type DataModelFromSchemaDefinition, type ActionBuilder, type MutationBuilder, type QueryBuilder,
  type GenericMutationCtx, type GenericQueryCtx,
} from "convex/server";
import { anyApi } from "convex/server";
import { convexAuthProvider, getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v, type GenericId } from "convex/values";
import type schema from "./schema";
import { researcherGithubId } from "./users";

type Model = DataModelFromSchemaDefinition<typeof schema>;
const mutation: MutationBuilder<Model, "public"> = mutationGeneric;
const internalMutation: MutationBuilder<Model, "internal"> = internalMutationGeneric;
const internalAction: ActionBuilder<Model, "internal"> = internalActionGeneric;
const query: QueryBuilder<Model, "public"> = queryGeneric;
const fail = (code: string): never => { throw new ConvexError(code); };

async function researcher(ctx: GenericQueryCtx<Model> | GenericMutationCtx<Model>) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) fail("FORBIDDEN");
  const allowed: unknown = JSON.parse(process.env.RESEARCHER_TOKEN_IDS ?? "[]");
  if (Array.isArray(allowed) && allowed.includes(identity?.tokenIdentifier)) return;
  if (!process.env.CONVEX_CLOUD_URL) fail("FORBIDDEN");
  const provider = convexAuthProvider();
  if (!("issuer" in provider) || identity?.issuer !== provider.issuer) fail("FORBIDDEN");
  const id = await getAuthUserId(ctx);
  if (!id || (await ctx.db.get("users", id))?.githubId !== researcherGithubId) fail("FORBIDDEN");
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

async function book(ctx: GenericMutationCtx<Model>, slotId: GenericId<"slots">, email: string, note = "", name = "", referrer = "") {
  const slot = await ctx.db.get("slots", slotId);
  if (!slot) return fail("SLOT_UNAVAILABLE");
  const existing = await ctx.db.query("bookings").withIndex("by_slot_email", q =>
    q.eq("slotId", slotId).eq("email", email)).unique();
  const confirmation = { startsAt: slot.startsAt };
  if (existing) return confirmation;
  if (!slot.open || slot.startsAt <= Date.now() || slot.remaining < 1) fail("SLOT_UNAVAILABLE");
  await ctx.db.insert("bookings", { slotId, email, ...(name ? { name } : {}), ...(referrer ? { referrer } : {}), ...(note ? { note } : {}) });
  await ctx.db.patch("slots", slotId, { remaining: slot.remaining - 1 });
  if (ctx.scheduler) {
    await ctx.scheduler.runAfter(0, anyApi.recruitment.sendBookingEmails, {
      email,
      name: name || "",
      referrer: referrer || "",
      startsAt: slot.startsAt,
      note: note || "",
    });
  }
  return confirmation;
}

export const availability = query({
  args: {},
  handler: async ctx => (await ctx.db.query("slots")
    .withIndex("by_open_start", q => q.eq("open", true).gt("startsAt", Date.now()))
    .filter(q => q.gt(q.field("remaining"), 0)).take(500))
    .map(({ _id: slotId, startsAt, remaining }) => ({ slotId, startsAt, remaining })),
});

export const reserve = mutation({
  args: { slotId: v.id("slots"), email: v.string(), name: v.optional(v.string()), referrer: v.optional(v.string()), note: v.optional(v.string()) },
  handler: async (ctx, { slotId, email, name, referrer, note }) => {
    await limit(ctx);
    if ((name?.length ?? 0) > 64) fail("INVALID_NAME");
    if ((referrer?.length ?? 0) > 64) fail("INVALID_REFERRER");
    if ((note?.length ?? 0) > 500) fail("INVALID_NOTE");
    return book(ctx, slotId, contact(email), note?.trim(), name?.trim(), referrer?.trim());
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
    await researcher(ctx);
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
    await researcher(ctx);
    if (!Number.isSafeInteger(startsAt) || startsAt <= Date.now()
      || !Number.isInteger(capacity) || capacity < 1 || capacity > 20) fail("INVALID_SLOT");
    const duplicate = await ctx.db.query("slots").withIndex("by_start", q => q.eq("startsAt", startsAt)).first();
    if (duplicate) fail("DUPLICATE_SLOT");
    return ctx.db.insert("slots", { startsAt, capacity, remaining: capacity, open: true });
  },
});

const SCHEDULE_TIMES = [
  "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30",
];

function parseIsoDay(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  if (!match) return null;
  const ms = Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== day.trim()) return null;
  return ms;
}

export const createScheduleSlots = mutation({
  args: { startDay: v.string(), endDay: v.string(), capacity: v.number() },
  handler: async (ctx, { startDay, endDay, capacity }) => {
    await researcher(ctx);
    const startMs = parseIsoDay(startDay);
    const endMs = parseIsoDay(endDay);
    if (startMs === null || endMs === null || endMs < startMs
      || (endMs - startMs) / 86_400_000 > 30
      || !Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      fail("INVALID_SLOT");
    }
    const now = Date.now();
    let created = 0;
    let skipped = 0;
    for (let dayMs = startMs; dayMs <= endMs; dayMs += 86_400_000) {
      const isoDay = new Date(dayMs).toISOString().slice(0, 10);
      for (const clock of SCHEDULE_TIMES) {
        const startsAt = Date.parse(`${isoDay}T${clock}:00+09:00`);
        if (startsAt <= now) {
          skipped++;
          continue;
        }
        const existing = await ctx.db.query("slots").withIndex("by_start", q => q.eq("startsAt", startsAt)).first();
        if (existing) {
          skipped++;
          continue;
        }
        await ctx.db.insert("slots", { startsAt, capacity, remaining: capacity, open: true });
        created++;
      }
    }
    return { created, skipped };
  },
});

const MORNING_TIMES = ["10:00", "10:30", "11:00", "11:30"];
const AFTERNOON_TIMES = ["14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00", "18:30"];

export const seedScheduleSlots = internalMutation({
  args: { startDay: v.string(), endDay: v.string(), capacity: v.number() },
  handler: async (ctx, { startDay, endDay, capacity }) => {
    const startMs = parseIsoDay(startDay);
    const endMs = parseIsoDay(endDay);
    if (startMs === null || endMs === null || endMs < startMs) fail("INVALID_SLOT");
    const now = Date.now();
    let created = 0;
    let skipped = 0;
    for (let dayMs = startMs; dayMs <= endMs; dayMs += 86_400_000) {
      const date = new Date(dayMs);
      const dow = date.getUTCDay(); // 0=Sun, 5=Fri, 6=Sat
      if (dow === 0 || dow === 6) continue;
      const isoDay = date.toISOString().slice(0, 10);
      const times = dow === 5 ? AFTERNOON_TIMES : [...MORNING_TIMES, ...AFTERNOON_TIMES];
      for (const clock of times) {
        const startsAt = Date.parse(`${isoDay}T${clock}:00+09:00`);
        if (startsAt <= now) {
          skipped++;
          continue;
        }
        const existing = await ctx.db.query("slots").withIndex("by_start", q => q.eq("startsAt", startsAt)).first();
        if (existing) {
          skipped++;
          continue;
        }
        await ctx.db.insert("slots", { startsAt, capacity, remaining: capacity, open: true });
        created++;
      }
    }
    return { created, skipped };
  },
});

export const setOpen = mutation({
  args: { slotId: v.id("slots"), open: v.boolean() },
  handler: async (ctx, { slotId, open }) => {
    await researcher(ctx);
    await ctx.db.patch("slots", slotId, { open });
  },
});

export const confirmInterest = mutation({
  args: { interestId: v.id("interests"), slotId: v.id("slots") },
  handler: async (ctx, { interestId, slotId }) => {
    await researcher(ctx);
    const record = await ctx.db.get("interests", interestId);
    if (!record || record.confirmed) return fail("INTEREST_UNAVAILABLE");
    await book(ctx, slotId, record.email);
    await ctx.db.patch("interests", interestId, { confirmed: true });
  },
});

export const cancel = mutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, { bookingId }) => {
    await researcher(ctx);
    const record = await ctx.db.get("bookings", bookingId);
    if (!record) return;
    const slot = await ctx.db.get("slots", record.slotId);
    if (slot) await ctx.db.patch("slots", slot._id, { remaining: Math.min(slot.capacity, slot.remaining + 1) });
    await ctx.db.delete("bookings", bookingId);
  },
});

export const removeInterest = mutation({
  args: { interestId: v.id("interests") },
  handler: async (ctx, { interestId }) => {
    await researcher(ctx);
    await ctx.db.delete("interests", interestId);
  },
});

export const sendBookingEmails = internalAction({
  args: { email: v.string(), name: v.string(), referrer: v.optional(v.string()), startsAt: v.number(), note: v.string() },
  handler: async (_ctx, { email, name, referrer, startsAt, note }) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return;
    const from = process.env.MAIL_FROM || "onboarding@resend.dev";
    const owner = "xps9630@gmail.com";
    const whenJa = new Intl.DateTimeFormat("ja-JP", {
      dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tokyo",
    }).format(startsAt);
    const whenEn = new Intl.DateTimeFormat("en-GB", {
      dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tokyo",
    }).format(startsAt);
    const who = name ? `${name} (${email})` : email;
    const send = (to: string, subject: string, text: string, replyTo?: string) =>
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
      });
    const guestBody = [
      `${name ? `${name} 様\n\n` : ""}視線計測実験へのご予約ありがとうございます。`,
      `以下の日時でご予約を確定いたしました。\n`,
      `日時: ${whenJa} (日本時間)`,
      `場所: 7号館2階 Media Studio`,
      `所要時間: 約10分（事前準備不要）\n`,
      `ご不明な点がございましたら、このメールへの返信（${owner}）にてご連絡ください。\n`,
      `王 平成\n九州大学 SDコース · Sodes Lab`,
      `\n---\n`,
      `${name ? `Dear ${name},\n\n` : "Hello,\n\n"}Thank you for signing up for our eye-tracking study.`,
      `Your appointment has been confirmed with the following details:\n`,
      `Date & Time: ${whenEn} (JST)`,
      `Location: Building 7, 2nd Floor, Media Studio`,
      `Duration: About 10 minutes (no preparation required)\n`,
      `If you have any questions, please reply to this email (${owner}).\n`,
      `Heisei Wang\nKyushu Univ. SD Course · Sodes Lab`,
    ].join("\n");
    await Promise.all([
      send(owner, `[新規予約] ${who} · ${whenJa}`, `新しい予約が入りました。\n\n参加者: ${who}\n日時: ${whenJa} (JST)${referrer ? `\n紹介者: ${referrer}` : ""}${note ? `\n備考: ${note}` : ""}`, email),
      send(email, "【九州大学 SDコース・Sodes Lab】実験予約のご確認 / Study Appointment Confirmation", guestBody, owner),
    ]);
  },
});
