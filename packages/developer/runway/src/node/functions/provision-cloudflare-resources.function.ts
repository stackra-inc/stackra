/**
 * Stackra file contract:
 * Purpose: `provisionCloudflareResources(plan, options)`, the stage of `runway resources` (and of `stackra runway up`,
 *          G7) that makes a `CloudflareResourcePlan` true in the account (STA-3856, plan gap G5): it lists each kind
 *          once, creates only what is missing (queues, then buckets, then KV namespaces) and answers the deploy job
 *          variables the Workers deploy binds them from: a bucket variable with its name, a KV variable with the id
 *          Cloudflare gave the namespace (found or created). Three modes: `names` prints the plan and calls nothing
 *          (the `--names` dry run), `plan` lists the account and says what is missing without creating it, `apply`
 *          creates.
 * Boundary: idempotent and never destructive: a second run creates nothing, and nothing is ever deleted, renamed or
 *           updated (the port cannot). A KV title held by more than one namespace is refused before anything is
 *           created, naming the title and how many hold it, so a binding never lands on the wrong data. It prints one
 *           line per resource: names and ids, which are not secrets. Credentials are the driver's, read by name.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0544 (decision 3, `runway data`'s idempotent style); ADR 0173;
 *                     STA-3856.
 */
import { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { CloudflareResources } from "#core/ports/cloudflare-resources.port";
import type { CloudflareResourcePlan } from "#core/types/cloudflare-resource-plan.type";
import type { CloudflareResourceOutcome } from "#node/types/cloudflare-resource-outcome.type";
import type { CloudflareResourcesMode } from "#node/types/cloudflare-resources-mode.type";
import type { CloudflareResourcesReport } from "#node/types/cloudflare-resources-report.type";

/** How a resource is named in a log line. */
const LABEL: Readonly<Record<CloudflareResourceKind, string>> = {
  [CloudflareResourceKind.Queue]: "queue",
  [CloudflareResourceKind.Bucket]: "bucket",
  [CloudflareResourceKind.Kv]: "kv namespace",
};

/**
 * Ensures every resource of `plan`.
 *
 * @param plan - the environment's resources (`cloudflareResourcePlanOf`).
 * @param options.resources - the account (`CloudflareApiResourcesDriver`, or the memory driver in a test).
 * @param options.mode - `names` (call nothing), `plan` (list only) or `apply` (create what is missing); default `apply`.
 * @param options.log - receives one line per resource.
 * @throws RunwayUnresolvedError when a KV title is held by more than one namespace, or a call fails.
 * @example
 * const report = await provisionCloudflareResources(plan, { resources: new CloudflareApiResourcesDriver(), log });
 * report.variables; // { LOGIN_DIRECTORY_KV_ID: "0f2a…", MEDIA_BUCKET: "identity-staging-media" }
 */
export async function provisionCloudflareResources(
  plan: CloudflareResourcePlan,
  options: {
    readonly resources: CloudflareResources;
    readonly mode?: CloudflareResourcesMode | undefined;
    readonly log: (line: string) => void;
  },
): Promise<CloudflareResourcesReport> {
  const mode = options.mode ?? "apply";
  const { resources: account, log } = options;
  const variables: Record<string, string> = {};
  const outcomes: CloudflareResourceOutcome[] = [];
  const say = (outcome: CloudflareResourceOutcome, members: readonly string[], note = ""): void =>
    log(
      `${LABEL[outcome.kind]} ${outcome.name}: ${outcome.state}${outcome.id === undefined ? "" : ` (id ${outcome.id})`} for ${members.join(", ")}${note}`,
    );

  if (plan.resources.length === 0)
    log(`no queue, bucket or KV namespace to ensure in ${plan.environment}`);

  // The `--names` dry run: the plan alone. A bucket's name is known now; a namespace's id is not.
  if (mode === "names") {
    for (const spec of plan.resources) {
      const outcome: CloudflareResourceOutcome = {
        kind: spec.kind,
        name: spec.name,
        state: "planned",
      };
      if (spec.kind === CloudflareResourceKind.Bucket)
        for (const variable of spec.variables) variables[variable] = spec.name;
      outcomes.push(outcome);
      say(outcome, spec.members, spec.deadLetter === true ? " (dead letter queue)" : "");
    }
    return { environment: plan.environment, resources: outcomes, variables };
  }

  // One list per kind that the plan needs, read before anything is created.
  const kinds = new Set(plan.resources.map((spec) => spec.kind));
  const queues = new Set(kinds.has(CloudflareResourceKind.Queue) ? await account.listQueues() : []);
  const buckets = new Set(
    kinds.has(CloudflareResourceKind.Bucket) ? await account.listBuckets() : [],
  );
  const namespaces = kinds.has(CloudflareResourceKind.Kv) ? await account.listKvNamespaces() : [];

  // Refuse an ambiguous title before creating anything: which namespace a binding would get is not Runway's guess.
  for (const spec of plan.resources.filter((item) => item.kind === CloudflareResourceKind.Kv)) {
    const held = namespaces.filter((namespace) => namespace.title === spec.name).length;
    if (held > 1)
      throw new RunwayUnresolvedError(
        `${held} KV namespaces are titled ${spec.name}: keep one (a person removes the others; runway never deletes), then run again`,
      );
  }

  for (const spec of plan.resources) {
    let outcome: CloudflareResourceOutcome;
    if (spec.kind === CloudflareResourceKind.Kv) {
      const found = namespaces.find((namespace) => namespace.title === spec.name);
      if (found !== undefined)
        outcome = { kind: spec.kind, name: spec.name, state: "exists", id: found.id };
      else if (mode === "plan") outcome = { kind: spec.kind, name: spec.name, state: "missing" };
      else {
        // oxlint-disable-next-line no-await-in-loop -- reason: one create at a time, in plan order, so a failure stops the rest
        const created = await account.createKvNamespace(spec.name);
        outcome = { kind: spec.kind, name: spec.name, state: "created", id: created.id };
      }
      if (outcome.id !== undefined)
        for (const variable of spec.variables) variables[variable] = outcome.id;
    } else {
      const live = spec.kind === CloudflareResourceKind.Queue ? queues : buckets;
      if (live.has(spec.name)) outcome = { kind: spec.kind, name: spec.name, state: "exists" };
      else if (mode === "plan") outcome = { kind: spec.kind, name: spec.name, state: "missing" };
      else {
        if (spec.kind === CloudflareResourceKind.Queue)
          // oxlint-disable-next-line no-await-in-loop -- reason: one create at a time, in plan order, so a failure stops the rest
          await account.createQueue(spec.name);
        // oxlint-disable-next-line no-await-in-loop -- reason: one create at a time, in plan order, so a failure stops the rest
        else await account.createBucket(spec.name);
        live.add(spec.name);
        outcome = { kind: spec.kind, name: spec.name, state: "created" };
      }
      if (spec.kind === CloudflareResourceKind.Bucket)
        for (const variable of spec.variables) variables[variable] = spec.name;
    }
    outcomes.push(outcome);
    say(outcome, spec.members, spec.deadLetter === true ? " (dead letter queue)" : "");
  }
  return { environment: plan.environment, resources: outcomes, variables };
}
