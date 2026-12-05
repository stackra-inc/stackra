/**
 * Stackra file contract:
 * Purpose: `encoreResourcesOf`, a service manifest's `encore` section: every Encore resource gen writes for the
 *          service (the service, its database, each integration and queue topic, each relay, typed and queue
 *          subscription, each CronJob, the cache cluster and its keyspaces, each bucket and each secret) with its subject, its declaring class and its name (a cluster also with its
 *          eviction policy, or `declared: "elsewhere"` when the app declares it once for several services), and the
 *          adopted root of its derived paths. A name is the one `defineService({ encore })` adopts for that subject,
 *          else the derived one (`defaultEncoreName`). The section is what `checkIdentityLock` locks and what the
 *          Encore emitters name each resource from (`encoreNameOf`).
 * Boundary: pure; reads the IR's adopted names, classes, publishers and services and the manifest this run built.
 *           Refuses an adopted name for a subject the service has no resource of (`runtime_name_unknown`, so a typo
 *           never silently provisions a new, empty resource), a name Encore would refuse or a malformed path root
 *           (`runtime_name_invalid`, also an `encore` value not written inline, such as a reference to a shared constant), and two resources of one kind on one name (`runtime_name_collision`; for
 *           subscriptions, two on one topic). The cluster and its keyspaces (`cache.entries`, `cache.sets`) are
 *           resources only of a service runway runs on the `encore` cache driver (`usesEncoreCache`), and a secret is
 *           one of each `@Secret` name it reads (`encoreSecretNames`, STA-2935); an adopted name for one it lacks is
 *           refused as unknown. An adopted cluster must state its eviction policy or `declared: "elsewhere"`
 *           (`runtime_name_invalid`): a policy is never assumed for an existing cluster. A keyspace the app declares
 *           itself (`keyspaces: { "<subject>": { name, cluster, declared: "elsewhere" } }`, STA-2949: counters,
 *           idempotency keys, one-time codes) is a locked row with its cluster, whether or not the service runs the
 *           `encore` cache driver; gen declares, renames and refuses none of them, but refuses one on a generated
 *           subject, one not declared elsewhere, or a name or cluster Encore would refuse (`runtime_name_invalid`), and
 *           two keyspaces with one key pattern on one cluster (`runtime_name_collision`). Nothing for a member that is
 *           not a service.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22: locked identities, `@Renamed` and refusals with a fix); ADR 0091
 *                     (the generated Encore app); ADR 0238 (decision 1: one database per service); STA-2933;
 *                     STA-2935; STA-2949.
 */
import type { EncoreNames, EncoreResource, StackraManifest } from "@stackra/contracts";

import { DEFAULT_QUEUE } from "#core/constants/default-queue.constant";
import { DEFAULT_EVICTION_POLICY } from "#core/constants/default-eviction-policy.constant";
import { ENCORE_EVICTION_POLICIES } from "#core/constants/encore-eviction-policies.constant";
import { ENCORE_NAME_RULES } from "#core/constants/encore-name-rules.constant";
import { ENCORE_PATH_PREFIX } from "#core/constants/encore-path-prefix.constant";
import { cronJobsOf } from "#core/functions/cron-jobs-of.function";
import { defaultEncoreName } from "#core/functions/default-encore-name.function";
import { encoreBucketsOf } from "#core/functions/encore-buckets-of.function";
import { encoreSecretNames } from "#core/functions/encore-secret-names.function";
import { encoreSubscriptionsOf } from "#core/functions/encore-subscriptions-of.function";
import { integrationWireNames } from "#core/functions/integration-wire-names.function";
import { jobQueues } from "#core/functions/job-queues.function";
import { usesDatabase } from "#core/functions/uses-database.function";
import { usesEncoreCache } from "#core/functions/uses-encore-cache.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { RefusalCode } from "#core/types/refusal-code.type";

/** A resource before its name is chosen. */
interface Subject {
  readonly kind: string;
  readonly subject: string;
  readonly class?: string;
  /** The topic subject a subscription is on: two subscriptions collide only on one topic. */
  readonly topic?: string;
  /** A keyspace the app declares itself (STA-2949): recorded and locked, never declared by gen. */
  readonly app?: true;
}

/** The kinds in the order the section lists them, with the `defineService({ encore })` map each adopts from. */
const KINDS: readonly { readonly kind: string; readonly map?: keyof EncoreNames }[] = [
  { kind: "service" },
  { kind: "database" },
  { kind: "topic", map: "topics" },
  { kind: "subscription", map: "subscriptions" },
  { kind: "cron", map: "crons" },
  { kind: "cluster" },
  { kind: "keyspace", map: "keyspaces" },
  { kind: "bucket", map: "buckets" },
  { kind: "secret", map: "secrets" },
];

/** The subjects of the `encore` cache driver's keyspaces: its entries and its sets. */
const KEYSPACES = ["cache.entries", "cache.sets"] as const;

/** The refusals' file: the adopted names are written in `stackra.config.ts`. */
const CONFIG = "stackra.config.ts";

/** One refusal about an adopted name. */
function refusal(code: RefusalCode, subject: string, message: string, fix: string): GenError {
  return { code, file: CONFIG, line: 0, column: 0, subject, message, fix };
}

/** The first job action class of each queue, by queue name. */
function queueClasses(manifest: StackraManifest): Map<string, string> {
  const classes = new Map<string, string>();
  for (const entry of (manifest.actions ?? []) as readonly Readonly<Record<string, unknown>>[]) {
    const job = entry["job"] as { readonly queue?: unknown } | undefined;
    if (entry["kind"] !== "action" || job === undefined) continue;
    const queue = typeof job.queue === "string" ? job.queue : DEFAULT_QUEUE;
    if (!classes.has(queue)) classes.set(queue, String(entry["class"]));
  }
  return classes;
}

/** Every resource subject of the service, in section order within each kind. */
function subjectsOf(ir: MemberIR, manifest: StackraManifest): Subject[] {
  const root = ir.rootModule?.name;
  const owner = root === undefined ? {} : { class: root };
  const subjects: Subject[] = [{ kind: "service", subject: "service", ...owner }];
  if (usesDatabase(ir)) subjects.push({ kind: "database", subject: "database", ...owner });
  for (const wire of integrationWireNames(manifest)) {
    const event = (manifest.events ?? []).find((candidate) => candidate.name === wire);
    subjects.push({
      kind: "topic",
      subject: wire,
      ...(event === undefined ? {} : { class: event.class }),
    });
  }
  const queues = queueClasses(manifest);
  for (const queue of jobQueues(manifest)) {
    const cls = queues.get(queue);
    subjects.push({
      kind: "topic",
      subject: `queue.${queue}`,
      ...(cls === undefined ? {} : { class: cls }),
    });
  }
  const plan = encoreSubscriptionsOf(ir, manifest);
  for (const wire of plan.relay?.sources.flatMap((source) => source.wires) ?? [])
    subjects.push({
      kind: "subscription",
      subject: `relay ${wire}`,
      class: plan.relay?.class ?? "",
      topic: wire,
    });
  for (const wire of plan.typed.flatMap((source) => source.wires)) {
    const cls = plan.listeners[wire];
    subjects.push({
      kind: "subscription",
      subject: wire,
      ...(cls === undefined ? {} : { class: cls }),
      topic: wire,
    });
  }
  for (const queue of jobQueues(manifest)) {
    const cls = queues.get(queue);
    subjects.push({
      kind: "subscription",
      subject: `queue.${queue}`,
      ...(cls === undefined ? {} : { class: cls }),
      topic: `queue.${queue}`,
    });
  }
  for (const row of cronJobsOf(ir, manifest))
    subjects.push({
      kind: "cron",
      subject: row.subject,
      ...(row.class === undefined ? {} : { class: row.class }),
    });
  if (usesEncoreCache(ir)) {
    subjects.push({ kind: "cluster", subject: "cache" });
    for (const keyspace of KEYSPACES) subjects.push({ kind: "keyspace", subject: keyspace });
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh key array; toSorted is ES2023 and the base lib is ES2022
  for (const subject of Object.keys(appKeyspacesOf(ir.encore ?? {})).sort())
    subjects.push({ kind: "keyspace", subject, app: true });
  for (const bucket of encoreBucketsOf(ir))
    subjects.push({ kind: "bucket", subject: bucket.key, class: bucket.class });
  for (const name of encoreSecretNames(ir)) subjects.push({ kind: "secret", subject: name });
  return subjects;
}

/** Whether a value is a plain object: a map of subjects to names. */
function isMap(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The keyspaces the app declares itself: each `keyspaces` row whose value is an object, by subject. */
function appKeyspacesOf(
  names: EncoreNames,
): Readonly<Record<string, Readonly<Record<string, unknown>>>> {
  const map: unknown = names.keyspaces;
  if (!isMap(map)) return {};
  const rows: Record<string, Readonly<Record<string, unknown>>> = {};
  for (const [subject, value] of Object.entries(map)) if (isMap(value)) rows[subject] = value;
  return rows;
}

/** The refusals of one keyspace the app declares itself: a generated subject, not elsewhere, a bad name or cluster. */
function appKeyspaceRefusals(subject: string, row: Readonly<Record<string, unknown>>): GenError[] {
  const at = `encore.keyspaces.${subject}`;
  const shape =
    'write `keyspaces: { "<subject>": { name: "<key pattern>", cluster: "<cluster>", declared: "elsewhere" } }` ' +
    "with the key pattern and cluster the app declares";
  if ((KEYSPACES as readonly string[]).includes(subject))
    return [
      refusal(
        "runtime_name_invalid",
        at,
        `\`${subject}\` is a keyspace gen declares for the \`encore\` cache driver; it cannot be declared elsewhere`,
        `adopt its key pattern as a string (\`keyspaces: { ${JSON.stringify(subject)}: "<key pattern>" }\`), or key the app's own keyspace by another subject`,
      ),
    ];
  const errors: GenError[] = [];
  if (row["declared"] !== "elsewhere")
    errors.push(
      refusal(
        "runtime_name_invalid",
        `${at}.declared`,
        `\`${at}\` is an object but not \`declared: "elsewhere"\`; gen declares only the cache's own keyspaces`,
        shape,
      ),
    );
  const name = row["name"];
  const pattern = ENCORE_NAME_RULES["app keyspace"];
  if (typeof name !== "string" || !(pattern?.test(name) ?? false))
    errors.push(
      refusal(
        "runtime_name_invalid",
        `${at}.name`,
        `the key pattern ${JSON.stringify(name)} of \`${subject}\` is not one the service runtime accepts`,
        `write the key pattern exactly as the app declares it, matching ${String(pattern)}`,
      ),
    );
  const cluster = row["cluster"];
  const rule = ENCORE_NAME_RULES["cluster"];
  if (typeof cluster !== "string" || !(rule?.test(cluster) ?? false))
    errors.push(
      refusal(
        "runtime_name_invalid",
        `${at}.cluster`,
        `the cluster ${JSON.stringify(cluster)} of \`${subject}\` is not a cluster name the service runtime accepts`,
        `name the \`CacheCluster\` the keyspace lives on (\`"academorix-strict"\`), matching ${String(rule)}`,
      ),
    );
  return errors;
}

/** The adopted cluster's refusals: not `{ name, evictionPolicy }` or `{ name, declared: "elsewhere" }`. */
function clusterRefusals(cluster: unknown): GenError[] {
  const shape =
    'write `cluster: { name: "<name>", evictionPolicy: "<policy>" }` with the policy the existing cluster runs with ' +
    '(`noeviction` for counters and locks, `allkeys-lru` for a cache), or `cluster: { name: "<name>", declared: ' +
    '"elsewhere" }` when the app declares it once for several services';
  if (!isMap(cluster) || typeof cluster["name"] !== "string")
    return [
      refusal(
        "runtime_name_invalid",
        "encore.cluster",
        `\`encore.cluster\` must name the cluster and its eviction policy, but it is ${JSON.stringify(cluster)}`,
        shape,
      ),
    ];
  const { declared, evictionPolicy } = cluster;
  if (declared !== undefined && declared !== "elsewhere")
    return [
      refusal(
        "runtime_name_invalid",
        "encore.cluster.declared",
        `\`encore.cluster.declared\` is ${JSON.stringify(declared)}; the only value is \`"elsewhere"\``,
        shape,
      ),
    ];
  if (declared === "elsewhere")
    return evictionPolicy === undefined
      ? []
      : [
          refusal(
            "runtime_name_invalid",
            "encore.cluster.evictionPolicy",
            "a cluster declared elsewhere takes its eviction policy from where it is declared",
            "remove `evictionPolicy`, or remove `declared` to declare the cluster in this service",
          ),
        ];
  if (
    typeof evictionPolicy !== "string" ||
    !(ENCORE_EVICTION_POLICIES as readonly string[]).includes(evictionPolicy)
  )
    return [
      refusal(
        "runtime_name_invalid",
        "encore.cluster.evictionPolicy",
        evictionPolicy === undefined
          ? `the adopted cluster \`${cluster["name"]}\` states no eviction policy; gen would re-declare it as ` +
              `\`${DEFAULT_EVICTION_POLICY}\` and Redis could evict keys the existing app keeps`
          : `${JSON.stringify(evictionPolicy)} is not a Redis eviction policy`,
        `${shape}; the policies are ${ENCORE_EVICTION_POLICIES.map((policy) => `\`${policy}\``).join(", ")}`,
      ),
    ];
  return [];
}

/** What a cluster row locks beside its name: its eviction policy, or that the app declares it elsewhere. */
function clusterTerms(
  names: EncoreNames,
): { readonly evictionPolicy: string } | { readonly declared: "elsewhere" } {
  const cluster: unknown = names.cluster;
  if (isMap(cluster) && cluster["declared"] === "elsewhere") return { declared: "elsewhere" };
  const policy = isMap(cluster) ? cluster["evictionPolicy"] : undefined;
  return { evictionPolicy: typeof policy === "string" ? policy : DEFAULT_EVICTION_POLICY };
}

/** The adopted name of one subject, when `defineService({ encore })` writes one. */
function adoptedOf(names: EncoreNames, kind: string, subject: string): unknown {
  if (kind === "service") return names.service;
  if (kind === "database") return names.database;
  if (kind === "cluster") return isMap(names.cluster) ? names.cluster["name"] : names.cluster;
  const map = KINDS.find((row) => row.kind === kind)?.map;
  const entries: unknown = map === undefined ? undefined : names[map];
  const value = isMap(entries) && Object.hasOwn(entries, subject) ? entries[subject] : undefined;
  // A keyspace the app declares itself is an object; its row is built from it, never named like a generated one.
  return kind === "keyspace" && isMap(value) ? undefined : value;
}

/**
 * The `encore` section of a service manifest and its refusals.
 *
 * @param ir - the member read by discovery (its `encore` adopted names included).
 * @param manifest - the manifest this run built, without the section.
 * @returns the section, or undefined for a member that is not a service.
 * @example
 * encoreResourcesOf(commerceIr, manifest).section?.resources[1]; // { kind: "database", subject: "database", name: "commerce", class: "CommerceModule" }
 */
export function encoreResourcesOf(
  ir: MemberIR,
  manifest: StackraManifest,
): { readonly section?: NonNullable<StackraManifest["encore"]>; readonly errors: GenError[] } {
  if (ir.layout !== "service") return { errors: [] };
  const names: EncoreNames = ir.encore ?? {};
  const errors: GenError[] = [];
  const subjects = subjectsOf(ir, manifest);

  // A `defineService` argument gen cannot read may hold adopted names it cannot see: refused, never read as `{}`.
  if (ir.serviceDefinitionNotStatic !== undefined)
    errors.push(
      refusal(
        "runtime_name_invalid",
        "defineService",
        `the defineService argument must be static data: ${ir.serviceDefinitionNotStatic}`,
        "pass one inline object of literals and enum cases to `export default defineService({ ... })`: no shorthand, spread, call, computed key or reference; gen reads the config without running it",
      ),
    );

  // An `encore` value gen cannot read (a reference to a shared constant) would silently fall back to derived names.
  if (ir.encoreNotInline !== undefined)
    errors.push(
      refusal(
        "runtime_name_invalid",
        "encore",
        `\`encore\` must be written inline as static data, but it is \`${ir.encoreNotInline}\``,
        "write the adopted names inline in `defineService({ encore: { ... } })`; gen reads the config without running it",
      ),
    );

  // An adopted cluster for a service that never runs the `encore` cache driver would provision nothing: refused.
  if (names.cluster !== undefined && !subjects.some((row) => row.kind === "cluster"))
    errors.push(
      refusal(
        "runtime_name_unknown",
        "encore.cluster",
        "`encore.cluster` names a cache cluster, but runway never selects the `encore` cache driver for the service",
        "set `config.cache.driver: encore` for an environment in runway.yaml, or remove `cluster`",
      ),
    );

  // An adopted cluster states the policy it runs with, or that the app declares it elsewhere: a policy is never
  // assumed, because re-declaring an existing `noeviction` cluster as a cache would let Redis evict counters and locks.
  if (names.cluster !== undefined) errors.push(...clusterRefusals(names.cluster));

  // An adopted name for a subject the service has no resource of is a typo or a stale row: refused, never ignored.
  for (const { kind, map } of KINDS) {
    if (map === undefined || names[map] === undefined) continue;
    if (!isMap(names[map])) {
      errors.push(
        refusal(
          "runtime_name_invalid",
          `encore.${map}`,
          `\`encore.${map}\` is not a map of subjects to names`,
          `write \`${map}: { "<subject>": "<name>" }\``,
        ),
      );
      continue;
    }
    const known = new Set(subjects.filter((row) => row.kind === kind).map((row) => row.subject));
    for (const subject of Object.keys(names[map]))
      if (!known.has(subject))
        errors.push(
          refusal(
            "runtime_name_unknown",
            `encore.${map}.${subject}`,
            `\`encore.${map}\` names \`${subject}\`, but the service has no ${kind} of that subject`,
            `key it by a subject the service has (${[...known].map((value) => `\`${value}\``).join(", ") || "none yet"}), or remove the row`,
          ),
        );
  }

  const resources: EncoreResource[] = [];
  const appKeyspaces = appKeyspacesOf(names);
  for (const row of subjects) {
    const app = row.app === true ? appKeyspaces[row.subject] : undefined;
    if (app !== undefined) {
      const refused = appKeyspaceRefusals(row.subject, app);
      errors.push(...refused);
      resources.push({
        kind: "keyspace",
        subject: row.subject,
        name: String(app["name"]),
        adopted: true,
        declared: "elsewhere",
        cluster: String(app["cluster"]),
      });
      continue;
    }
    const adopted = adoptedOf(names, row.kind, row.subject);
    const rule = ENCORE_NAME_RULES[row.kind];
    if (adopted !== undefined && (typeof adopted !== "string" || !(rule?.test(adopted) ?? false)))
      errors.push(
        refusal(
          "runtime_name_invalid",
          `${row.kind} ${row.subject}`,
          `the adopted ${row.kind} name ${JSON.stringify(adopted)} is not one the service runtime accepts`,
          `write the name exactly as the existing app declares it, matching ${String(rule)}`,
        ),
      );
    const name =
      typeof adopted === "string" ? adopted : defaultEncoreName(row.kind, ir.member, row.subject);
    resources.push({
      kind: row.kind,
      subject: row.subject,
      name,
      ...(row.class === undefined ? {} : { class: row.class }),
      ...(typeof adopted === "string" ? { adopted: true as const } : {}),
      ...(row.kind === "cluster" ? clusterTerms(names) : {}),
    });
  }

  // Two resources of one kind on one name would be one Encore resource; subscriptions only clash on one topic.
  // Keyspaces collide only on one cluster: the generated ones live on the cache cluster, the app's on their own.
  const cacheCluster = resources.find((resource) => resource.kind === "cluster")?.name;
  const owners = new Map<string, string>();
  for (const [index, resource] of resources.entries()) {
    const topic =
      resource.kind === "keyspace"
        ? `on ${resource.cluster ?? cacheCluster ?? ""}`
        : subjects[index]?.topic;
    const slot = `${resource.kind} ${topic === undefined ? "" : `${topic} `}${resource.name}`;
    const holder = owners.get(slot);
    if (holder === undefined) {
      owners.set(slot, resource.subject);
      continue;
    }
    errors.push(
      refusal(
        "runtime_name_collision",
        `${resource.kind} ${resource.subject}`,
        `the ${resource.kind} of \`${resource.subject}\` and of \`${holder}\` are both named \`${resource.name}\``,
        "adopt a distinct name for one of them in `defineService({ encore })`",
      ),
    );
  }

  const prefix = names.paths?.prefix;
  if (prefix !== undefined && (typeof prefix !== "string" || !ENCORE_PATH_PREFIX.test(prefix)))
    errors.push(
      refusal(
        "runtime_name_invalid",
        "encore.paths.prefix",
        `the adopted path root ${JSON.stringify(prefix)} is not a path`,
        'write lowercase kebab segments, each after a `/`, with no trailing `/` (`"/commerce"`)',
      ),
    );
  return {
    section: {
      ...(typeof prefix === "string" ? { paths: { prefix } } : {}),
      resources,
    },
    errors,
  };
}
