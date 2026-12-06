/**
 * Stackra file contract:
 * Purpose: unit tests of `coerceQueryInput` and its use by `serveGuardedCall` over a registered input schema: `limit=20`
 *          becomes 20, `limit=abc` stays a string and the schema refuses it, `active=true` becomes true, repeated and
 *          single values fill an array field, a string field keeps `"007"`, a wrapped (optional, default) number
 *          coerces, an object or record field takes its JSON text (and a path param beside it stays the path's), an
 *          unregistered class or none coerces nothing.
 * Boundary: test only; real zod schemas registered with `registerSchemas`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2577 note); ADR 0095 as amended by 0294; ADR 0260
 *                     (decision 4, amendment of 2026-11-30).
 */
import type { Container } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { registerSchemas, schemaOf } from "@stackra/validation";
import { vi } from "vitest";
import { z } from "zod";

import { coerceQueryInput } from "#server/functions/coerce-query-input.function";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";

/** A call's container that binds no resolver chain, so the scope step leaves the call's options as they are. */
const NO_CHAIN = {
  has: () => false,
  get: () => {
    throw new Error("this test binds nothing");
  },
} as unknown as Pick<Container, "get" | "has">;

/** A list query's input. */
class ListInput {}
registerSchemas([
  [
    ListInput,
    z.object({
      limit: z.number().int().optional(),
      page: z.number().default(1),
      active: z.boolean().optional(),
      ids: z.array(z.string()).optional(),
      sizes: z.array(z.number()).optional(),
      code: z.string().optional(),
      status: z.enum(["open", "paid"]).optional(),
    }),
  ],
]);

/** A read addressed by an athlete and a filters object. */
class AttendanceInput {}
registerSchemas([
  [
    AttendanceInput,
    z.object({
      athleteId: z.string(),
      filters: z.object({ from: z.string(), teamIds: z.array(z.string()).optional() }),
      tags: z.record(z.string(), z.string()).optional(),
    }),
  ],
]);

/** A class nobody registered. */
class UnregisteredInput {}

describe(coerceQueryInput, () => {
  it("turns a finite number into a number and leaves other text as sent", () => {
    expect(coerceQueryInput({ limit: "20", page: "2.5" }, ListInput)).toEqual({
      limit: 20,
      page: 2.5,
    });
    const refused = coerceQueryInput({ limit: "abc" }, ListInput);
    expect(refused).toEqual({ limit: "abc" });
    expect(schemaOf(ListInput).safeParse(refused).success).toBe(false);
    expect(coerceQueryInput({ limit: "" }, ListInput)).toEqual({ limit: "" });
  });

  it("takes true and false only for a boolean", () => {
    expect(coerceQueryInput({ active: "true" }, ListInput)).toEqual({ active: true });
    expect(coerceQueryInput({ active: "false" }, ListInput)).toEqual({ active: false });
    expect(coerceQueryInput({ active: "1" }, ListInput)).toEqual({ active: "1" });
  });

  it("fills an array field from repeated and from single values, element-wise", () => {
    expect(coerceQueryInput({ ids: ["a", "b"] }, ListInput)).toEqual({ ids: ["a", "b"] });
    expect(coerceQueryInput({ ids: "a" }, ListInput)).toEqual({ ids: ["a"] });
    expect(coerceQueryInput({ sizes: ["1", "x"] }, ListInput)).toEqual({ sizes: [1, "x"] });
  });

  it("keeps an enum value a string, valid or not, for the schema to judge", () => {
    const valid = coerceQueryInput({ status: "open" }, ListInput);
    expect(valid).toEqual({ status: "open" });
    expect(schemaOf(ListInput).safeParse(valid).success).toBe(true);
    const invalid = coerceQueryInput({ status: "void" }, ListInput);
    expect(invalid).toEqual({ status: "void" });
    expect(schemaOf(ListInput).safeParse(invalid).success).toBe(false);
  });

  it("keeps a string field as sent", () => {
    expect(coerceQueryInput({ code: "007" }, ListInput)).toEqual({ code: "007" });
  });

  it("takes an object or record field from the JSON text the client sends", () => {
    expect(
      coerceQueryInput(
        { filters: '{"from":"2026-09-01","teamIds":["t1"]}', tags: '{"kit":"home"}' },
        AttendanceInput,
      ),
    ).toEqual({ filters: { from: "2026-09-01", teamIds: ["t1"] }, tags: { kit: "home" } });
  });

  it("leaves object text that is not a JSON object as sent, for the schema to refuse", () => {
    for (const text of ["{oops", "[1]", "null", "7"]) {
      const sent = coerceQueryInput({ athleteId: "ath_1", filters: text }, AttendanceInput);
      expect(sent).toEqual({ athleteId: "ath_1", filters: text });
      expect(schemaOf(AttendanceInput).safeParse(sent).success).toBe(false);
    }
  });

  it("leaves unknown fields alone and coerces nothing without a registered schema", () => {
    expect(coerceQueryInput({ other: "1" }, ListInput)).toEqual({ other: "1" });
    expect(coerceQueryInput({ limit: "20" }, UnregisteredInput)).toEqual({ limit: "20" });
    expect(coerceQueryInput({ limit: "20" }, undefined)).toEqual({ limit: "20" });
  });
});

describe("serveGuardedCall query input", () => {
  it("passes a GET's typed query to the call", async () => {
    const execute = vi.fn(async (_input: unknown) => ({}));
    await serveGuardedCall({
      container: NO_CHAIN,
      request: new Request("https://api.example.test/orders?limit=20&ids=a&active=true"),
      path: "/orders",
      maxBodyBytes: 1024,
      anonymous: true,
      input: ListInput,
      guard: async () => undefined,
      authenticate: async () => ({ actor: { kind: ActorKind.Anonymous, id: "anon_1" as never } }),
      execute,
    });
    expect(execute.mock.calls[0]?.[0]).toEqual({ limit: 20, ids: ["a"], active: true });
  });

  it("passes both arguments of a two-argument read: the path param and the filters object", async () => {
    const execute = vi.fn(async (_input: unknown) => ({}));
    const filters = encodeURIComponent(JSON.stringify({ from: "2026-09-01" }));
    await serveGuardedCall({
      container: NO_CHAIN,
      request: new Request(
        `https://api.example.test/app/athletes/ath_1/attendance?filters=${filters}&athleteId=ath_9`,
      ),
      path: "/app/athletes/:athleteId/attendance",
      maxBodyBytes: 1024,
      anonymous: true,
      input: AttendanceInput,
      guard: async () => undefined,
      authenticate: async () => ({ actor: { kind: ActorKind.Anonymous, id: "anon_1" as never } }),
      execute,
    });
    expect(execute.mock.calls[0]?.[0]).toEqual({
      athleteId: "ath_1",
      filters: { from: "2026-09-01" },
    });
  });
});
