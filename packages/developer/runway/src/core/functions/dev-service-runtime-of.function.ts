/**
 * Stackra file contract:
 * Purpose: `devServiceRuntimeOf(member, root)`, where `stackra dev` runs a service, read from runway.yaml: on local
 *          workerd (`DevServiceRuntime.Worker`, no Docker) when the dev environment sends services to Cloudflare
 *          Workers (`environments.dev.destinations.services: cloudflare-workers`, the member's runway over the root's,
 *          as gen's `readWorkerTarget` reads every environment), otherwise on the self-hosted service runtime with its
 *          dev compose (`DevServiceRuntime.Engine`). `stackra create --target workers` writes that line, so an app
 *          started on Workers develops on Workers too.
 * Boundary: pure; reads two parsed YAML documents and never throws: a missing or malformed file reads as no
 *           destination (that is Runway's check). The hosting preset never sends dev anywhere (dev never ships), so
 *           `hosting: cloudflare` alone keeps the engine: the dev environment opts in by writing the line.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1 and 2); ADR 0296 (the member runway over the root's); STA-3294 (Q10).
 */
import { DevServiceRuntime } from "#core/enums/dev-service-runtime.enum";

/** The destination that runs a service on Cloudflare Workers. */
const WORKERS = "cloudflare-workers";

/** The field `key` of a mapping, or undefined. */
function fieldOf(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Readonly<Record<string, unknown>>)[key]
    : undefined;
}

/** `environments.dev.destinations.services` of a parsed runway, or undefined. */
function devServicesOf(runway: unknown): unknown {
  return fieldOf(
    fieldOf(fieldOf(fieldOf(runway, "environments"), "dev"), "destinations"),
    "services",
  );
}

/**
 * The dev runtime of a service.
 *
 * @param member - the service's own runway.yaml, parsed (undefined when it has none).
 * @param root - the repository's root runway.yaml, parsed (undefined when there is none).
 * @example
 * devServiceRuntimeOf(undefined, { environments: { dev: { destinations: { services: "cloudflare-workers" } } } });
 * // "worker"
 */
export function devServiceRuntimeOf(member: unknown, root: unknown): DevServiceRuntime {
  const destination = devServicesOf(member) ?? devServicesOf(root);
  return destination === WORKERS ? DevServiceRuntime.Worker : DevServiceRuntime.Engine;
}
