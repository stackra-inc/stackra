/**
 * Stackra file contract:
 * Purpose: `renderWfpMetadata`, the metadata of a one-Worker app bundle's upload into a dispatch namespace (ADR 0542
 *          amendment of 2026-12-08, STA-3622), in the Cloudflare API's form: the bundle's bindings rendered as a
 *          generated service's are (`renderWorkerBindings` over the merged facts and the settings' `service` block:
 *          Hyperdrive, queue producers, R2, KV, Durable Objects, the Secrets Store, the version metadata) plus the
 *          D1 databases and plain-text vars the settings declare and the outbound hook's gateway URL (each checked
 *          against the secret names of `wfpSecretNamesOf`, so no name is bound twice); the Durable
 *          Object migrations still to apply after the live tag; the compatibility date and flags; the tags. No Cron
 *          Trigger is uploaded: the bundle's crons run from its tick route.
 * Boundary: pure: `env` is passed in; nothing is read from the process. No secret enters the metadata here (the
 *           provider adds the `secret_text` bindings just before it uploads). Every problem of one render is reported
 *           together in one `RunwayInvalidError` naming the setting and the env var, never a value: an unset or
 *           malformed id, a queue the bundle consumes while `consumers` is `refuse`, a `service.placement` (not set on
 *           a user Worker by this destination), a binding name used twice, an outbound URL that is not https.
 *           `renderWorkerBindings`' paths are rewritten to `targets.cloudflare-wfp.service`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 to 4, amendment of 2026-12-08); ADR 0173.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { renderWorkerBindings } from "#core/functions/render-worker-bindings.function";
import { wfpSecretNamesOf } from "#core/functions/wfp-secret-names-of.function";
import type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
import type { RenderWfpMetadataOptions } from "#core/types/render-wfp-metadata-options.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WfpBinding } from "#core/types/wfp-binding.type";
import type { WfpScriptMetadata } from "#core/types/wfp-script-metadata.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";
import type { WranglerBindings } from "#core/types/wrangler-bindings.type";

/** A D1 database id: a uuid, nothing that could break out of JSON. */
const ID = /^[A-Za-z0-9-]+$/;

/** An https URL with no whitespace. */
const HTTPS = /^https:\/\/\S+$/;

/** Where the settings live. */
const PATH = "targets.cloudflare-wfp";

/** The facts without the bundle rows: what `renderWorkerBindings` reads. */
function serviceFactsOf(bundle: WorkerBundleFacts): WorkerBuildFacts {
  return Object.fromEntries(
    Object.entries(bundle).filter(([key]) => key !== "members"),
  ) as WorkerBuildFacts;
}

/**
 * The upload metadata of `bundle` under `settings` in an environment whose values are `env`.
 *
 * @param bundle - the merged facts (`mergeWorkerBuildFacts`).
 * @param settings - the parsed `targets.cloudflare-wfp` block.
 * @param env - the deploy job's environment, where each id is read by the env var the settings name.
 * @param options - the environment, the main module, the tags and the live script.
 * @throws RunwayInvalidError naming every problem of the render (see the file contract).
 * @example
 * const metadata = renderWfpMetadata(bundle, settings, process.env, { environment: "production",
 *   mainModule: "worker.js", tags: ["app-shop-42", "env-production"] });
 * metadata.bindings.map((binding) => binding.type); // ["hyperdrive", "version_metadata", "plain_text"]
 */
export function renderWfpMetadata(
  bundle: WorkerBundleFacts,
  settings: CloudflareWfpSettings,
  env: Readonly<Record<string, string | undefined>>,
  options: RenderWfpMetadataOptions,
): WfpScriptMetadata {
  const issues: RunwayIssue[] = [];
  const live = options.live ?? undefined;
  let rendered: WranglerBindings | undefined;
  try {
    rendered = renderWorkerBindings(serviceFactsOf(bundle), settings.service, env, {
      member: bundle.member,
      environment: options.environment,
      live: live === undefined ? undefined : { tag: live.migrationTag, classes: live.classes },
    });
  } catch (error) {
    if (!(error instanceof RunwayInvalidError)) throw error;
    // The service renderer names a `cloudflare-workers` member; here the block is the destination's own.
    const from = `targets.cloudflare-workers.members.${bundle.member}.service`;
    issues.push(
      ...error.issues.map((issue) => ({
        ...issue,
        path: issue.path.startsWith(from)
          ? `${PATH}.service${issue.path.slice(from.length)}`
          : issue.path,
      })),
    );
  }

  if (settings.service.placement !== undefined)
    issues.push({
      path: `${PATH}.service.placement`,
      message: "this destination sets no placement on a user Worker: remove service.placement",
    });
  // From the facts, so the refusal is reported even when an id problem stopped the binding render.
  const consumed = bundle.queues.filter((queue) => queue.consume).map((queue) => queue.name);
  if (consumed.length > 0 && settings.consumers === "refuse")
    issues.push({
      path: `${PATH}.consumers`,
      message: `the bundle consumes ${consumed.join(", ")}: a user Worker's queue consumers are attached by the host; set consumers: platform once it does`,
    });

  const bindings: WfpBinding[] = [];
  if (rendered !== undefined) {
    for (const row of rendered.hyperdrive ?? [])
      bindings.push({ type: "hyperdrive", name: row.binding, id: row.id });
    for (const row of rendered.queues?.producers ?? [])
      bindings.push({ type: "queue", name: row.binding, queue_name: row.queue });
    for (const row of rendered.r2_buckets ?? [])
      bindings.push({ type: "r2_bucket", name: row.binding, bucket_name: row.bucket_name });
    for (const row of rendered.kv_namespaces ?? [])
      bindings.push({ type: "kv_namespace", name: row.binding, namespace_id: row.id });
    for (const row of rendered.durable_objects?.bindings ?? [])
      bindings.push({
        type: "durable_object_namespace",
        name: row.name,
        class_name: row.class_name,
      });
    for (const row of rendered.secrets_store_secrets ?? [])
      bindings.push({
        type: "secrets_store_secret",
        name: row.binding,
        store_id: row.store_id,
        secret_name: row.secret_name,
      });
    bindings.push({ type: "version_metadata", name: rendered.version_metadata.binding });
  }
  for (const [binding, variable] of Object.entries(settings.d1)) {
    const id = env[variable] ?? "";
    if (id === "")
      issues.push({
        path: `${PATH}.d1.${binding}`,
        message: `Set ${variable} in the deploy job's environment`,
      });
    else if (!ID.test(id))
      issues.push({
        path: `${PATH}.d1.${binding}`,
        message: `${variable} does not hold a D1 database id`,
      });
    bindings.push({ type: "d1", name: binding, id });
  }
  for (const [binding, text] of Object.entries(settings.vars))
    bindings.push({ type: "plain_text", name: binding, text });
  if (settings.outbound !== undefined) {
    const reference = settings.outbound.url;
    const variable = reference.startsWith("$") ? reference.slice(1) : undefined;
    const url = variable === undefined ? reference : (env[variable] ?? "");
    if (variable !== undefined && url === "")
      issues.push({
        path: `${PATH}.outbound.url`,
        message: `Set ${variable} in the deploy job's environment`,
      });
    else if (!HTTPS.test(url))
      issues.push({
        path: `${PATH}.outbound.url`,
        message: `${variable ?? "the outbound URL"} is not an https:// URL`,
      });
    bindings.push({ type: "plain_text", name: settings.outbound.binding, text: url });
  }

  // One name, one binding: a var or the gateway URL must not shadow a resource or a secret the services read.
  const names = new Map<string, number>();
  for (const binding of bindings) names.set(binding.name, (names.get(binding.name) ?? 0) + 1);
  for (const name of Object.keys(wfpSecretNamesOf(bundle, settings)))
    names.set(name, (names.get(name) ?? 0) + 1);
  for (const [name, count] of names)
    if (count > 1)
      issues.push({
        path: PATH,
        message: `${name} is bound more than once: rename the var or the binding`,
      });

  if (issues.length > 0 || rendered === undefined)
    throw new RunwayInvalidError("deploy environment", issues);

  // The migrations after the live tag: the renderer orders them from the live state, applied ones first.
  const all = rendered.migrations ?? [];
  const appliedUpTo =
    live?.migrationTag === undefined ? -1 : all.findIndex((row) => row.tag === live.migrationTag);
  const pending = all.slice(appliedUpTo + 1);
  const last = all.at(-1);
  return {
    main_module: options.mainModule,
    compatibility_date: settings.compatibilityDate,
    compatibility_flags: [...rendered.compatibility_flags],
    bindings,
    tags: [...options.tags],
    ...(pending.length === 0 || last === undefined
      ? {}
      : {
          migrations: {
            ...(live?.migrationTag === undefined ? {} : { old_tag: live.migrationTag }),
            new_tag: last.tag,
            steps: pending.map((row) => ({ new_sqlite_classes: [...row.new_sqlite_classes] })),
          },
        }),
  };
}
