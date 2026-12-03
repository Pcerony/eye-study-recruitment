import { httpRouter, type ApiFromModules, type FilterApi, type FunctionReference } from "convex/server";
import { internal as generatedInternal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type * as eyeTracking from "./eyeTracking";

// Deploy regenerates the API declarations; the checked-in version predates this module.
const internal = generatedInternal as typeof generatedInternal & FilterApi<
  ApiFromModules<{ eyeTracking: typeof eyeTracking }>,
  FunctionReference<"mutation", "internal">
>;

const http = httpRouter();
const path = "/api/eye-tracking/runs";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const text = (value: unknown): value is string => typeof value === "string" && !!value.trim();
const optionalText = (value: unknown) => text(value) ? value : undefined;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: cors });
}

http.route({
  path,
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: cors })),
});

http.route({
  path,
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const key = process.env.EYE_TRACKING_INGEST_KEY;
    if (key && request.headers.get("Authorization") !== `Bearer ${key}`) {
      return json({ ok: false, error: "Unauthorized" }, 401);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }
    if (!text(body?.runUuid) || !uuid.test(body.runUuid)
      || !text(body.sessionUuid) || !uuid.test(body.sessionUuid)
      || !text(body.mode) || !text(body.startedAt) || !Array.isArray(body.points)) {
      return json({ ok: false, error: "Invalid tracking run" }, 400);
    }
    let payloadStorageId: Id<"_storage"> | undefined;
    try {
      const quality = body.calibrationQuality;
      const calibrationQuality = quality === undefined || JSON.stringify(quality).length > 16_384
        ? undefined : quality;
      payloadStorageId = await ctx.storage.store(new Blob(
        [JSON.stringify(body)], { type: "application/json" },
      ));
      const { status } = await ctx.runMutation(internal.eyeTracking.saveRun, {
        runUuid: body.runUuid,
        sessionUuid: body.sessionUuid,
        participantLabel: optionalText(body.participantLabel) ?? "",
        mode: body.mode,
        roundIndex: finite(body.roundIndex) ? body.roundIndex : undefined,
        plant: optionalText(body.plant),
        designVersion: optionalText(body.designVersion),
        imageId: optionalText(body.imageId ?? body.image?.id),
        startedAt: body.startedAt,
        endedAt: optionalText(body.endedAt) ?? body.startedAt,
        duration: finite(body.duration) ? body.duration : 0,
        pointCount: body.points.length,
        calibrationQuality,
        payloadStorageId,
        createdAt: Date.now(),
      });
      payloadStorageId = undefined; // Ownership passed to the mutation, including duplicate cleanup.
      return json({ ok: true, runUuid: body.runUuid, status }, status === "inserted" ? 201 : 200);
    } catch (error) {
      if (payloadStorageId) {
        try {
          await ctx.storage.delete(payloadStorageId);
        } catch (cleanupError) {
          console.error("Eye tracking blob cleanup failed", cleanupError instanceof Error ? cleanupError.name : "Unknown error");
        }
      }
      console.error("Eye tracking ingest failed", error instanceof Error ? error.name : "Unknown error");
      return json({ ok: false, error: "Unable to save run" }, 500);
    }
  }),
});

export default http;
