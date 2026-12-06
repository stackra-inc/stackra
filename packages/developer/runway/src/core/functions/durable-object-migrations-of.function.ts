/**
 * Stackra file contract:
 * Purpose: `durableObjectMigrationsOf(classes, live, member)`, the wrangler `migrations` of a generated Workers service
 *          and the classes they create: one `new_sqlite_classes` migration per class, tagged `<ClassName>-v1` so a tag
 *          never depends on which other classes a deploy carries. Wrangler applies every migration after the Worker's
 *          live tag, in array order, so the order is built from what Cloudflare reports: the classes already live
 *          (the one whose tag is live last), then the new ones in gen's order. A deploy whose classes are all live has
 *          nothing `pending`, so the Workers provider keeps its staged rollout instead of a 100% `wrangler deploy`.
 * Boundary: pure. Refuses, with a `RunwayInvalidError`, a live class the build no longer selects (removing a class
 *           needs a `deleted_classes` migration that deletes its data: Runway never writes one; keep the driver or
 *           migrate by hand) and a live tag Runway did not write (a Worker first deployed by hand).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 4: Durable Object classes bound when config selects their driver); ADR 0519
 *                     (decision 3).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { durableObjectTag } from "#core/functions/durable-object-tag.function";
import type { DurableObjectMigrations } from "#core/types/durable-object-migrations.type";
import type { LiveDurableObjects } from "#core/types/live-durable-objects.type";

/**
 * The migrations of `classes` given the Worker's `live` state.
 *
 * @param classes - the class names gen bound, in gen's order (duplicates are dropped).
 * @param live - the Worker's live state; `undefined` for a Worker never deployed.
 * @param member - the runway member key, for the refusal's path.
 * @throws RunwayInvalidError when a live class is no longer selected, or the live tag is not one Runway wrote.
 * @example
 * durableObjectMigrationsOf(["LockObject", "CacheObject"], { tag: "LockObject-v1", classes: ["LockObject"] }, "api");
 * // { migrations: [{ tag: "LockObject-v1", … }, { tag: "CacheObject-v1", … }], pending: ["CacheObject"] }
 */
export function durableObjectMigrationsOf(
  classes: readonly string[],
  live: LiveDurableObjects | undefined,
  member: string,
): DurableObjectMigrations {
  const wanted = [...new Set(classes)];
  const path = `targets.cloudflare-workers.members.${member}.service`;
  const existing = new Set(live?.classes ?? []);
  const dropped = [...existing].filter((name) => !wanted.includes(name));
  if (dropped.length > 0)
    throw new RunwayInvalidError("runway.yaml", [
      {
        path,
        message: `Durable Object class ${dropped.join(", ")} is live but no longer selected: removing a class deletes its data, which Runway never does; keep its driver selected or remove it by hand with a deleted_classes migration`,
      },
    ]);
  const tagged = live?.tag;
  const tagClass = wanted.find((name) => durableObjectTag(name) === tagged);
  // Live classes with no live tag (or a tag of another shape) cannot be placed: wrangler would create them again.
  if (
    (tagged === undefined && existing.size > 0) ||
    (tagged !== undefined && (tagClass === undefined || !existing.has(tagClass)))
  )
    throw new RunwayInvalidError("runway.yaml", [
      {
        path,
        message: `the Worker's live migration tag ${tagged ?? "(none)"} is not one Runway wrote for its classes (${wanted.join(", ") || "none"}); deploy it by hand once or rename the Worker`,
      },
    ]);
  // Everything before the live tag counts as applied, so the live classes come first and the tagged one last of them.
  const applied = [
    ...wanted.filter((name) => existing.has(name) && name !== tagClass),
    ...(tagClass === undefined ? [] : [tagClass]),
  ];
  const pending = wanted.filter((name) => !existing.has(name));
  return {
    migrations: [...applied, ...pending].map((name) => ({
      tag: durableObjectTag(name),
      new_sqlite_classes: [name],
    })),
    pending,
  };
}
