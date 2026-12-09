/**
 * Stackra file contract:
 * Purpose: `cloudflareResourcePlanOf({ environment, members, env })`, the Cloudflare account resources a product's
 *          Worker members declare in one environment (STA-3856, plan gap G5), read from the same facts and settings the
 *          Workers deploy binds them from, so the names created are the names bound:
 *          - a generated service (a member with a `service` block): one queue per queue in gen's facts, named with the
 *            environment's prefix (`queueNamePrefixOf`), and its dead letter queue (`service.queues.deadLetterSuffix`)
 *            when the service consumes it, as `renderWorkerBindings` and infra-cloudflare's `workerServiceResources`
 *            name them; one R2 bucket per bucket binding, named by the value its `service.buckets` variable holds in
 *            the run's environment, else `<worker>-<binding>`; one KV namespace per KV binding, titled
 *            `<worker>-<binding>`, whose id goes into its `service.kv` variable;
 *          - a hand-written member (no `service` block): every queue its `wrangler.jsonc` produces to, consumes or
 *            dead-letters to, every `r2_buckets` bucket name, and every `kv_namespaces` entry whose id is a placeholder
 *            the member's `ids` maps to a variable (titled `<wrangler name or key>-<environment>-<binding>`); a literal
 *            id or name is used as written, and a KV entry with a literal id is already bound, so it is not planned.
 *          A resource two members bind (a publisher and a subscriber of one queue) is planned once with both members.
 * Boundary: pure: the files are read by the caller (`readCloudflareResourcePlan`) and `env` is passed in, from which
 *           only a bucket variable's value (a bucket name, not a secret) is read. Every problem of one plan is reported
 *           together in one `RunwayInvalidError` naming the setting or file, never a value: a generated service with no
 *           facts yet, a queue or bucket name Cloudflare would refuse, a binding with no variable, a placeholder queue
 *           name whose variable is unset.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4); ADR 0519; ADR 0173 (names in git, values from the job);
 *                     STA-3856.
 */
import { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { queueNamePrefixOf } from "#core/functions/queue-name-prefix-of.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import type { CloudflareResourceMember } from "#core/types/cloudflare-resource-member.type";
import type { CloudflareResourcePlan } from "#core/types/cloudflare-resource-plan.type";
import type { CloudflareResourceSpec } from "#core/types/cloudflare-resource-spec.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** A Cloudflare Queues name: lower-case letters, digits and dashes, at most 63 characters. */
const QUEUE_NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** An R2 bucket name: 3 to 63 lower-case letters, digits and inner dashes (the rule `renderWorkerBindings` keeps). */
const BUCKET_NAME = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

/** The longest KV namespace title Cloudflare accepts. */
const KV_TITLE_MAX = 512;

/** The order kinds are planned and ensured in: queues, then buckets, then namespaces. */
const KIND_ORDER: readonly CloudflareResourceKind[] = [
  CloudflareResourceKind.Queue,
  CloudflareResourceKind.Bucket,
  CloudflareResourceKind.Kv,
];

/** Where a member's settings live in runway.yaml, for an issue's path. */
const memberPath = (key: string): string => `targets.cloudflare-workers.members.${key}`;

/** `LOGIN_DIRECTORY` as a name segment: `login-directory`. */
const slug = (binding: string): string =>
  binding
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");

/** A plain object, or undefined. */
function record(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** The objects of an array field, ignoring anything else. */
function rows(value: unknown): Readonly<Record<string, unknown>>[] {
  return Array.isArray(value)
    ? value.map(record).filter((row): row is Record<string, unknown> => row !== undefined)
    : [];
}

/**
 * The account resources `members` declare in `environment`.
 *
 * @param input.environment - the runway environment (`staging`).
 * @param input.members - each Worker member with its settings, facts or wrangler config (`CloudflareResourceMember`).
 * @param input.env - the run's environment; only a bucket or placeholder variable's value (a name) is read.
 * @throws RunwayInvalidError naming every problem at once (see the Boundary above).
 * @example
 * const plan = cloudflareResourcePlanOf({ environment: "staging", members, env: process.env });
 * plan.resources; // [{ kind: "queue", name: "staging-identity-events", members: ["identity"], variables: [] }, …]
 */
export function cloudflareResourcePlanOf(input: {
  readonly environment: string;
  readonly members: readonly CloudflareResourceMember[];
  readonly env?: Readonly<Record<string, string | undefined>> | undefined;
}): CloudflareResourcePlan {
  const { environment } = input;
  const env = input.env ?? {};
  const issues: RunwayIssue[] = [];
  // One entry per kind and name; members and variables accumulate as more members bind it.
  const planned = new Map<
    string,
    {
      kind: CloudflareResourceKind;
      name: string;
      members: string[];
      variables: string[];
      deadLetter: boolean;
    }
  >();

  /** Adds (or joins) one resource; `variable` is the deploy job variable that receives its name or id. */
  const add = (
    kind: CloudflareResourceKind,
    name: string,
    member: string,
    variable?: string,
    deadLetter = false,
  ): void => {
    const id = `${kind}:${name}`;
    const entry = planned.get(id) ?? {
      kind,
      name,
      members: [],
      variables: [],
      deadLetter,
    };
    if (!entry.members.includes(member)) entry.members.push(member);
    if (variable !== undefined && !entry.variables.includes(variable))
      entry.variables.push(variable);
    planned.set(id, entry);
  };

  /** Checks a queue name before planning it. */
  const queue = (name: string, member: string, path: string, deadLetter = false): void => {
    if (!QUEUE_NAME.test(name))
      issues.push({
        path,
        message: `queue ${name} is not a Cloudflare Queues name (at most 63 lower-case letters, digits and dashes)`,
      });
    else add(CloudflareResourceKind.Queue, name, member, undefined, deadLetter);
  };

  /** Checks a bucket name before planning it. */
  const bucket = (name: string, member: string, path: string, variable?: string): void => {
    if (!BUCKET_NAME.test(name))
      issues.push({
        path,
        message: `bucket ${name} is not an R2 bucket name (3 to 63 lower-case letters, digits and inner dashes)`,
      });
    else add(CloudflareResourceKind.Bucket, name, member, variable);
  };

  /** Checks a KV title before planning it. */
  const kv = (title: string, member: string, path: string, variable: string): void => {
    if (title.length > KV_TITLE_MAX)
      issues.push({ path, message: `KV title ${title} is longer than ${KV_TITLE_MAX} characters` });
    else add(CloudflareResourceKind.Kv, title, member, variable);
  };

  for (const member of input.members) {
    const { key, settings } = member;
    const service = settings.service;
    if (service !== undefined) {
      // A generated service: gen's facts say what it binds; without them nothing can be planned for it.
      const facts = member.facts;
      if (facts === undefined) {
        issues.push({
          path: `${memberPath(key)}.service`,
          message: `${key} has no Workers build: run \`stackra runway workers:export --env ${environment} --member ${key}\` first`,
        });
        continue;
      }
      // The Worker name and queue prefix this environment renders; a template that cannot render is reported below.
      let worker: string;
      let prefix = "";
      try {
        worker = workerNameOf(service.name, key, environment);
        if (facts.queues.length > 0)
          prefix = queueNamePrefixOf(service.queues.namePrefix, environment, key);
      } catch (error) {
        if (!(error instanceof RunwayInvalidError)) throw error;
        issues.push(...error.issues);
        continue;
      }
      // Queues: every queue the service produces to, and the dead letter queue of each it consumes.
      for (const row of facts.queues) {
        queue(`${prefix}${row.name}`, key, `${memberPath(key)}.service.queues.namePrefix`);
        if (row.consume)
          queue(
            `${prefix}${row.name}${service.queues.deadLetterSuffix}`,
            key,
            `${memberPath(key)}.service.queues.deadLetterSuffix`,
            true,
          );
      }
      // Buckets: the name the deploy binds is the value of the bucket's variable; unset, Runway names it.
      for (const { binding } of facts.buckets) {
        const variable = service.buckets[binding];
        const path = `${memberPath(key)}.service.buckets.${binding}`;
        if (variable === undefined) {
          issues.push({
            path,
            message: `the service binds ${binding}: name the env var holding its bucket name`,
          });
          continue;
        }
        const given = env[variable] ?? "";
        bucket(given === "" ? `${worker}-${slug(binding)}` : given, key, path, variable);
      }
      // KV: Runway titles the namespace; Cloudflare gives the id, which goes into the binding's variable.
      for (const { binding } of facts.kv) {
        const variable = service.kv[binding];
        const path = `${memberPath(key)}.service.kv.${binding}`;
        if (variable === undefined) {
          issues.push({
            path,
            message: `the service binds ${binding}: name the env var holding its namespace id`,
          });
          continue;
        }
        kv(`${worker}-${slug(binding)}`, key, path, variable);
      }
      continue;
    }

    // A hand-written member: its own wrangler.jsonc names what it binds; `ids` maps a placeholder to a variable.
    const wrangler = member.wrangler;
    if (wrangler === undefined) continue;
    const file = `${settings.path}/wrangler.jsonc`;
    const variableOf = new Map(
      Object.entries(settings.ids).map(([variable, placeholder]) => [placeholder, variable]),
    );
    const base = `${typeof wrangler["name"] === "string" ? wrangler["name"] : key}-${environment}`;
    /** A queue or bucket name as written, or the value of the variable its placeholder maps to. */
    const nameOf = (
      value: unknown,
      path: string,
    ): { name: string; variable?: string } | undefined => {
      if (typeof value !== "string" || value === "") return undefined;
      const variable = variableOf.get(value);
      if (variable === undefined) return { name: value };
      const given = env[variable] ?? "";
      if (given === "") {
        issues.push({
          path,
          message: `${value} is a placeholder for ${variable}: set ${variable} in the run's environment, or write the name`,
        });
        return undefined;
      }
      return { name: given, variable };
    };
    const queues = record(wrangler["queues"]);
    for (const [index, row] of rows(queues?.["producers"]).entries()) {
      const found = nameOf(row["queue"], `${file}#queues.producers.${index}.queue`);
      if (found !== undefined) queue(found.name, key, `${file}#queues.producers.${index}.queue`);
    }
    for (const [index, row] of rows(queues?.["consumers"]).entries()) {
      const found = nameOf(row["queue"], `${file}#queues.consumers.${index}.queue`);
      if (found !== undefined) queue(found.name, key, `${file}#queues.consumers.${index}.queue`);
      const dead = nameOf(
        row["dead_letter_queue"],
        `${file}#queues.consumers.${index}.dead_letter_queue`,
      );
      if (dead !== undefined)
        queue(dead.name, key, `${file}#queues.consumers.${index}.dead_letter_queue`, true);
    }
    for (const [index, row] of rows(wrangler["r2_buckets"]).entries()) {
      const path = `${file}#r2_buckets.${index}.bucket_name`;
      const found = nameOf(row["bucket_name"], path);
      if (found !== undefined) bucket(found.name, key, path, found.variable);
    }
    for (const [index, row] of rows(wrangler["kv_namespaces"]).entries()) {
      // Only a placeholder id is Runway's to fill: a literal id names a namespace that already exists.
      const id = row["id"];
      const variable = typeof id === "string" ? variableOf.get(id) : undefined;
      const binding = typeof row["binding"] === "string" ? row["binding"] : `kv-${index}`;
      if (variable !== undefined)
        kv(`${base}-${slug(binding)}`, key, `${file}#kv_namespaces.${index}.id`, variable);
    }
  }

  if (issues.length > 0) throw new RunwayInvalidError("runway resources", issues);
  const resources: CloudflareResourceSpec[] = KIND_ORDER.flatMap((kind) =>
    [...planned.values()]
      .filter((entry) => entry.kind === kind)
      .map(({ deadLetter, ...entry }) => ({ ...entry, ...(deadLetter ? { deadLetter } : {}) })),
  );
  return { environment, resources };
}
