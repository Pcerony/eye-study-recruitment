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
