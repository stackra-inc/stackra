/**
 * Stackra file contract:
 * Purpose: unit tests of `durableObjectMigrationsOf`: a never-deployed Worker gets every class as new in gen's order; a
 *          Worker whose classes are all live has nothing pending (the staged rollout survives); a new class comes after
 *          the live ones with the live tag last of them, whatever order gen lists them in; a dropped live class, a live
 *          tag Runway did not write and live classes with no tag are refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); ADR 0519 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { durableObjectMigrationsOf } from "#core/functions/durable-object-migrations-of.function";
import { durableObjectTag } from "#core/functions/durable-object-tag.function";

const CLASSES = ["LockObject", "CacheObject", "RealtimeRoomObject"];

describe("durableObjectMigrationsOf", () => {
  it("creates every class of a never-deployed Worker in gen's order, each tagged by its class", () => {
    expect(durableObjectMigrationsOf(CLASSES, undefined, "api")).toEqual({
      migrations: CLASSES.map((name) => ({
        tag: durableObjectTag(name),
        new_sqlite_classes: [name],
      })),
      pending: CLASSES,
    });
  });

  it("has nothing pending when every class is live, so the rollout stays staged", () => {
    const { pending, migrations } = durableObjectMigrationsOf(
      CLASSES,
      { tag: "CacheObject-v1", classes: CLASSES },
      "api",
    );
    expect(pending).toEqual([]);
    // The live tag is last of the applied ones, so wrangler applies nothing after it.
    expect(migrations.at(-1)?.tag).toBe("CacheObject-v1");
  });

  it("puts a new class after the live ones even when gen lists it first", () => {
    const { migrations, pending } = durableObjectMigrationsOf(
      CLASSES,
      { tag: "RealtimeRoomObject-v1", classes: ["RealtimeRoomObject", "CacheObject"] },
      "api",
    );
    expect(migrations.map((migration) => migration.tag)).toEqual([
      "CacheObject-v1",
      "RealtimeRoomObject-v1",
      "LockObject-v1",
    ]);
    expect(pending).toEqual(["LockObject"]);
  });

  it("refuses a dropped live class, a foreign live tag and live classes with no tag", () => {
    expect(() =>
      durableObjectMigrationsOf(
        ["LockObject"],
        { tag: "LockObject-v1", classes: ["LockObject", "CacheObject"] },
        "api",
      ),
    ).toThrow(RunwayInvalidError);
    expect(() =>
      durableObjectMigrationsOf(["LockObject"], { tag: "v1", classes: ["LockObject"] }, "api"),
    ).toThrow(/not one Runway wrote/);
    expect(() =>
      durableObjectMigrationsOf(["LockObject"], { classes: ["LockObject"] }, "api"),
    ).toThrow(/\(none\)/);
  });
});
