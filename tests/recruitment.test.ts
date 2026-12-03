import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import { expect, test, vi, afterEach } from "vitest";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const api = anyApi.recruitment;
afterEach(() => vi.unstubAllEnvs());

async function setup() {
  const t = convexTest(schema, modules);
  const admin = t.withIdentity({ subject: "researcher", issuer: "https://auth.example.test" });
  vi.stubEnv("RESEARCHER_TOKEN_IDS", JSON.stringify([ "https://auth.example.test|researcher" ]));
  const startsAt = Date.now() + 600_000;
  const slotId = await admin.mutation(api.createSlot, { startsAt, capacity: 1 });
  return { t, admin, slotId, startsAt };
}

test("the last seat can only be reserved once", async () => {
  const { t, slotId } = await setup();
  const results = await Promise.allSettled(["a", "b"].map(name =>
    t.mutation(api.reserve, { slotId, email: name + "@example.test" })));
  expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
  expect(await t.query(api.availability, {})).toEqual([]);
});

test("retries are idempotent and cancellation returns a seat", async () => {
  const { t, admin, slotId, startsAt } = await setup();
  const first = await t.mutation(api.reserve, { slotId, email: "a@example.test" });
  expect(await t.mutation(api.reserve, { slotId, email: " A@example.test " })).toEqual(first);
  const { bookings } = await admin.query(api.dashboard, {});
  expect(bookings).toHaveLength(1);
  await admin.mutation(api.cancel, { bookingId: bookings[0]._id });
  expect(await t.query(api.availability, {})).toEqual([{ slotId, startsAt, remaining: 1 }]);
});

test("public availability does not expose contact data or grant admin access", async () => {
  const { t, admin, slotId, startsAt } = await setup();
  const outsider = t.withIdentity({ subject: "student", issuer: "https://auth.example.test" });
  await t.mutation(api.interest, { email: "a@example.test", preference: "Monday" });
  expect(await t.query(api.availability, {})).toEqual([{ slotId, startsAt, remaining: 1 }]);
  await expect(t.query(api.dashboard, {})).rejects.toThrow("FORBIDDEN");
  await expect(outsider.mutation(api.setOpen, { slotId, open: false })).rejects.toThrow("FORBIDDEN");
  expect((await admin.query(api.dashboard, {})).interests).toHaveLength(1);
});

test("creates schedule slots idempotently and skips past times", async () => {
  const { t, admin } = await setup();
  const futureDay = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  const pastDay = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);

  await expect(t.mutation(api.createScheduleSlots, {
    startDay: futureDay,
    endDay: futureDay,
    capacity: 1,
  })).rejects.toThrow("FORBIDDEN");

  const first = await admin.mutation(api.createScheduleSlots, {
    startDay: futureDay,
    endDay: futureDay,
    capacity: 1,
  });
  expect(first).toEqual({ created: 14, skipped: 0 });

  const second = await admin.mutation(api.createScheduleSlots, {
    startDay: futureDay,
    endDay: futureDay,
    capacity: 2,
  });
  expect(second).toEqual({ created: 0, skipped: 14 });

  const past = await admin.mutation(api.createScheduleSlots, {
    startDay: pastDay,
    endDay: pastDay,
    capacity: 1,
  });
  expect(past).toEqual({ created: 0, skipped: 14 });
});
