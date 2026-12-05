/**
 * Stackra file contract:
 * Purpose: `checkEncoreNameLock`, the Encore-name rule of `stackra gen --check` (STA-2933): a resource whose Encore
 *          name differs from the one the committed manifest's `encore.resources` locked fails with `identity_changed`,
 *          because Encore provisions a renamed database empty and a renamed topic or subscription without its
 *          messages. A resource is the same one when its kind and subject match, or, when its subject changed too
 *          (a renamed event, action or member), when it is the one lost and the one gained resource of that kind
 *          declared by one class. The change passes when the class carries `@Renamed(<the locked name>)` (a new,
 *          empty resource is wanted), or when the event only had its version bumped (a new event version is a new
 *          topic, ADR 0305 rule 5); the other fix is to adopt the locked name in `defineService({ encore })`. A cluster's eviction policy is locked
 *          with its name: a changed policy fails too, since Encore would reconfigure the existing cluster.
 * Boundary: pure; reads both manifests' `encore` sections. A resource that disappeared is a removal, not a change.
 *           A resource with no class (the stored schedules' tick) can only be adopted, never `@Renamed`. A keyspace the
 *           app declares itself (STA-2949) locks its key pattern; its cluster is recorded, not locked, so the app can
 *           move it to another cluster (one-time codes onto a `noeviction` one) knowing its keys start empty there.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22: the manifest lock and `@Renamed`); ADR 0305 (rule 5: the event
 *                     version bump); STA-2933; STA-2935; STA-2949.
 */
import type { EncoreResource, StackraManifest } from "@stackra/contracts";

import { isEventBump } from "#core/functions/is-event-bump.function";
import type { GenError } from "#core/types/gen-error.type";

/** The `defineService({ encore })` map each kind is adopted through. */
const MAPS: Readonly<Record<string, string>> = {
  topic: "topics",
  subscription: "subscriptions",
  cron: "crons",
  keyspace: "keyspaces",
  bucket: "buckets",
  secret: "secrets",
};

/** What Encore loses when it provisions a resource of each kind anew; topics and subscriptions lose their messages. */
const LOSS: Readonly<Record<string, string>> = {
  database: ", empty",
  bucket: ", empty",
  cluster: ", empty (every cached value gone)",
  keyspace: ", empty (every cached value gone)",
  secret: ", unset (its value is set under the old name)",
};

/** The `kind subject` slot of a resource. */
function slot(resource: EncoreResource): string {
  return `${resource.kind} ${resource.subject}`;
}

/** The wire name a topic or subscription subject is about (`relay orders.order.paid.v1` → the wire name). */
function wireOf(subject: string): string {
  return subject.startsWith("relay ") ? subject.slice("relay ".length) : subject;
}

/** The rows of `resource`'s kind declared by its class (none for a classless resource). */
function byClass(rows: readonly EncoreResource[], resource: EncoreResource): EncoreResource[] {
  return rows.filter(
    (row) => row.class !== undefined && row.class === resource.class && row.kind === resource.kind,
  );
}

/** The `cluster` value that adopts `locked` as it was: its name with its policy, or declared elsewhere. */
function clusterValue(locked: EncoreResource): string {
  const terms =
    locked.declared === "elsewhere"
      ? 'declared: "elsewhere"'
      : `evictionPolicy: ${JSON.stringify(locked.evictionPolicy ?? "allkeys-lru")}`;
  return `{ name: ${JSON.stringify(locked.name)}, ${terms} }`;
}

/** How to keep the locked name: the `defineService({ encore })` line that adopts it. */
function adoptLine(resource: EncoreResource, name: string, locked?: EncoreResource): string {
  if (resource.kind === "cluster" && locked !== undefined)
    return `\`encore: { cluster: ${clusterValue({ ...locked, name })} }\``;
  // A keyspace the app declares itself is adopted with its cluster and `declared: "elsewhere"` (STA-2949).
  if (resource.kind === "keyspace" && locked?.declared === "elsewhere")
    return `\`encore: { keyspaces: { ${JSON.stringify(resource.subject)}: { name: ${JSON.stringify(name)}, cluster: ${JSON.stringify(locked.cluster ?? "")}, declared: "elsewhere" } } }\``;
  const map = MAPS[resource.kind];
  return map === undefined
    ? `\`encore: { ${resource.kind}: ${JSON.stringify(name)} }\``
    : `\`encore: { ${map}: { ${JSON.stringify(resource.subject)}: ${JSON.stringify(name)} } }\``;
}

/**
 * The `identity_changed` errors of `next`'s Encore names against the locked `previous`.
 *
 * @param previous - the committed manifest.
 * @param next - the manifest this run derives.
 * @param renames - class name to the identity its `@Renamed(old)` records.
 * @example
 * checkEncoreNameLock(committed, derived, new Map([["ShopModule", "orders"]]));
 */
export function checkEncoreNameLock(
  previous: StackraManifest,
  next: StackraManifest,
  renames: ReadonlyMap<string, string>,
): GenError[] {
  const locked = previous.encore?.resources ?? [];
  const now = next.encore?.resources ?? [];
  const lockedSlots = new Map(locked.map((resource) => [slot(resource), resource]));
  const nowSlots = new Set(now.map(slot));
  // The resources whose subject changed, by kind and class: paired only one to one.
  const lost = locked.filter((resource) => !nowSlots.has(slot(resource)));
  const gained = now.filter((resource) => !lockedSlots.has(slot(resource)));

  const errors: GenError[] = [];
  for (const resource of now) {
    let before = lockedSlots.get(slot(resource));
    if (before === undefined) {
      const lostOfClass = byClass(lost, resource);
      if (lostOfClass.length !== 1 || byClass(gained, resource).length !== 1) continue;
      before = lostOfClass[0];
      if (before === undefined) continue;
      // A new version of an event is a new topic (ADR 0305 rule 5), and so are its subscriptions.
      if (
        (resource.kind === "topic" || resource.kind === "subscription") &&
        isEventBump(wireOf(before.subject), wireOf(resource.subject))
      )
        continue;
    }
    // A cluster's eviction policy is locked with its name: Encore would reconfigure the existing cluster, and a
    // `noeviction` cluster turned into a cache lets Redis evict counters and locks under memory pressure.
    if (
      resource.kind === "cluster" &&
      before.name === resource.name &&
      before.evictionPolicy !== undefined &&
      resource.evictionPolicy !== undefined &&
      before.evictionPolicy !== resource.evictionPolicy
    ) {
      errors.push({
        code: "identity_changed",
        file: "stackra.config.ts",
        line: 0,
        column: 0,
        subject: `${resource.kind} ${resource.subject}`,
        message: `the locked eviction policy \`${before.evictionPolicy}\` of the cache cluster \`${resource.name}\` became \`${resource.evictionPolicy}\`; the service runtime would reconfigure the existing cluster`,
        fix: `keep it with ${adoptLine(resource, before.name, before)} in defineService`,
      });
      continue;
    }
    if (before.name === resource.name) continue;
    if (resource.class !== undefined && renames.get(resource.class) === before.name) continue;
    errors.push({
      code: "identity_changed",
      file: "stackra.config.ts",
      line: 0,
      column: 0,
      subject: `${resource.kind} ${resource.subject}`,
      message: `the locked ${resource.kind} name \`${before.name}\` became \`${resource.name}\`; the service runtime would provision it anew${LOSS[resource.kind] ?? ", without its messages"}`,
      fix:
        `keep it with ${adoptLine(resource, before.name, before)} in defineService` +
        (resource.class === undefined
          ? ""
          : `, or add @Renamed(${JSON.stringify(before.name)}) to ${resource.class} to accept a new ${resource.kind}`),
    });
  }
  return errors;
}
