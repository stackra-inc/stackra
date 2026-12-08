/**
 * Stackra file contract:
 * Purpose: `mergeWorkerBuildFacts`, the facts of a one-Worker app bundle from gen's facts of each bundled service
 *          (ADR 0542 amendment of 2026-12-08, STA-3622): one Worker merges its services' bindings, so a binding name
 *          two services share is one resource (one Hyperdrive database per app, one KV namespace, one bucket, one
 *          Durable Object namespace), queues, crons, secrets and flags are the union, and each service keeps a row
 *          with its mount, the queues it consumes, the crons it runs, its migrations folder and its probes, which the
 *          bundle entry routes by. The entry module is `WORKER_BUNDLE_FILES.entry`, the bundle's version proof and
 *          probes are the first service's (every service's must agree on the version binding).
 * Boundary: pure. Every conflict of one merge is reported together in one `RunwayInvalidError`, naming the services
 *           and the binding or queue, never a value: a member key that is no host label, two services on one mount, two
 *           services binding one name to different databases, Durable Object classes or queues, one queue carrying jobs
 *           for one service and events for another, one queue consumed by two services (a Worker consumes a queue once),
 *           and version proofs that disagree. Services are merged in the order given; rows keep that order.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4, amendment of 2026-12-08); STA-3622.
 */
import { WORKER_BUNDLE_FILES } from "#core/constants/worker-bundle-files.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";
import type { WorkerBundleInput } from "#core/types/worker-bundle-input.type";

/** A member key that is also a host label: the name of its in-process origin. */
const HOST_LABEL = /^[a-z][a-z0-9-]*$/;

/** A mount: `/`, or slash-separated path segments with no trailing slash. */
const MOUNT = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;

/** The settings path of a bundled member, for the refusals. */
const at = (member: string): string => `targets.cloudflare-wfp.members.${member}`;

/** One queue of the merged facts. */
type Queue = WorkerBuildFacts["queues"][number];

/** One Durable Object row of the merged facts. */
type DurableObject = WorkerBuildFacts["durableObjects"][number];

/**
 * The facts of the bundle `app` of `services`.
 *
 * @param app - the app's name, written as the facts' `member` (`shop`).
 * @param services - each service's member key, folder, mount and facts, in bundle order.
 * @throws RunwayInvalidError naming every conflict of the merge, when there is any (see the file contract).
 * @example
 * const bundle = mergeWorkerBuildFacts("shop", [
 *   { member: "orders", folder: "services/orders", facts: ordersFacts },
 *   { member: "billing", folder: "services/billing", mount: "/pay", facts: billingFacts },
 * ]);
 * bundle.members.map((row) => row.mount); // ["/orders", "/pay"]
 */
export function mergeWorkerBuildFacts(
  app: string,
  services: readonly WorkerBundleInput[],
): WorkerBundleFacts {
  const issues: RunwayIssue[] = [];
  if (services.length === 0)
    throw new RunwayInvalidError("runway.yaml", [
      { path: "targets.cloudflare-wfp.members", message: "List a service to bundle" },
    ]);

  const mounts = new Map<string, string>();
  const flags = new Set<string>();
  const secrets = new Set<string>();
  const queues = new Map<string, { readonly row: Queue; readonly from: string }>();
  const queueBindings = new Map<string, { readonly name: string; readonly from: string }>();
  const consumers = new Map<string, string>();
  const crons: WorkerBuildFacts["crons"][number][] = [];
  const objects = new Map<string, { readonly row: DurableObject; readonly from: string }>();
  const buckets = new Set<string>();
  const kv = new Set<string>();
  let database:
    | { readonly binding: string; readonly migrations: string; readonly from: string }
    | undefined;
  const first = services[0] as WorkerBundleInput;
  const proof = first.facts.versionProof;

  const members = services.map(({ member, folder, mount, facts }) => {
    if (!HOST_LABEL.test(member))
      issues.push({
        path: at(member),
        message: `${member} is not a host label (lower-case letters, digits and dashes): a bundled service's key names its in-process origin`,
      });
    const path = mount ?? `/${member}`;
    if (!MOUNT.test(path))
      issues.push({
        path: `${at(member)}.mount`,
        message: `"${path}" is not a mount: use "/" or a path such as "/orders"`,
      });
    const taken = mounts.get(path);
    if (taken !== undefined)
      issues.push({
        path: `${at(member)}.mount`,
        message: `${member} and ${taken} are both mounted at ${path}`,
      });
    mounts.set(path, member);

    for (const flag of facts.compatibilityFlags) flags.add(flag);
    for (const name of facts.secrets) secrets.add(name);
    for (const { binding } of facts.buckets) buckets.add(binding);
    for (const { binding } of facts.kv) kv.add(binding);

    if (
      facts.versionProof.binding !== proof.binding ||
      facts.versionProof.header !== proof.header ||
      facts.versionProof.route !== proof.route
    )
      issues.push({
        path: at(member),
        message: `${member}'s version proof (${facts.versionProof.binding}) differs from ${first.member}'s (${proof.binding}): one Worker has one version`,
      });

    // One database per app: every service that reads one must read it through the same binding.
    if (facts.database !== undefined) {
      if (database === undefined) database = { ...facts.database, from: member };
      else if (database.binding !== facts.database.binding)
        issues.push({
          path: at(member),
          message: `${member} reads its database through ${facts.database.binding} and ${database.from} through ${database.binding}: a bundle binds one database`,
        });
    }

    for (const queue of facts.queues) {
      const seen = queues.get(queue.name);
      if (seen === undefined) queues.set(queue.name, { row: queue, from: member });
      else if (seen.row.carries !== queue.carries || seen.row.binding !== queue.binding)
        issues.push({
          path: at(member),
          message: `${member} and ${seen.from} both use the queue ${queue.name}, bound or carried differently (${queue.binding}/${queue.carries} and ${seen.row.binding}/${seen.row.carries})`,
        });
      else if (queue.consume && !seen.row.consume)
        queues.set(queue.name, { row: queue, from: member });
      const bound = queueBindings.get(queue.binding);
      if (bound !== undefined && bound.name !== queue.name)
        issues.push({
          path: at(member),
          message: `${member} binds ${queue.binding} to the queue ${queue.name} and ${bound.from} to ${bound.name}: one binding names one queue`,
        });
      else queueBindings.set(queue.binding, { name: queue.name, from: member });
      if (queue.consume) {
        const consumer = consumers.get(queue.name);
        if (consumer !== undefined && consumer !== member)
          issues.push({
            path: at(member),
            message: `${member} and ${consumer} both consume the queue ${queue.name}: a Worker consumes a queue once`,
          });
        else consumers.set(queue.name, member);
      }
    }

    for (const row of facts.crons)
      if (!crons.some((known) => known.cron === row.cron && known.runs === row.runs))
        crons.push(row);

    for (const row of facts.durableObjects) {
      const seen = objects.get(row.binding);
      if (seen === undefined) objects.set(row.binding, { row, from: member });
      else if (seen.row.className !== row.className || seen.row.from !== row.from)
        issues.push({
          path: at(member),
          message: `${member} binds ${row.binding} to ${row.className} and ${seen.from} to ${seen.row.className}: one binding runs one class`,
        });
    }

    return {
      member,
      folder,
      mount: path,
      consumes: facts.queues.filter((queue) => queue.consume).map((queue) => queue.name),
      crons: [...new Set(facts.crons.map((row) => row.cron))],
      ...(facts.database === undefined ? {} : { migrations: facts.database.migrations }),
      classes: [...new Set(facts.durableObjects.map((row) => row.className))],
      probes: { ...facts.probes },
    };
  });

  if (issues.length > 0) throw new RunwayInvalidError("runway.yaml", issues);
  // `database` is assigned inside the callback above; read it through a local the compiler does not narrow.
  const shared = database as { readonly binding: string; readonly migrations: string } | undefined;
  return {
    version: 1,
    member: app,
    main: WORKER_BUNDLE_FILES.entry,
    compatibilityFlags: [...flags],
    queues: [...queues.values()].map(({ row }) => ({ ...row })),
    crons,
    durableObjects: [...objects.values()].map(({ row }) => ({ ...row })),
    ...(shared === undefined
      ? {}
      : { database: { binding: shared.binding, migrations: shared.migrations } }),
    buckets: [...buckets].map((binding) => ({ binding })),
    kv: [...kv].map((binding) => ({ binding })),
    secrets: [...secrets],
    probes: { ...first.facts.probes },
    versionProof: { ...proof },
    members,
  };
}
