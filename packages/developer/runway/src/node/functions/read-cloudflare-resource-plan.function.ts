/**
 * Stackra file contract:
 * Purpose: `readCloudflareResourcePlan(root, environment, env?)`, the `CloudflareResourcePlan` of a repository in one
 *          environment: it reads the root runway's `targets.cloudflare-workers` members, gen's facts of each generated
 *          service (`<member>/.stackra/worker/stackra-worker.json`, `WORKER_SERVICE_FILES.facts`, written by
 *          `stackra runway workers:export`) and the `wrangler.jsonc` of each hand-written member, then plans with
 *          `cloudflareResourcePlanOf`.
 * Boundary: reads files only, calls nothing. JSONC comments and trailing commas are dropped before parsing, as the
 *           Workers deploy does. A runway with no Workers target plans nothing; an environment the root does not
 *           declare, a target that does not parse, or facts in another shape are refused naming the path.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 2); ADR 0352 (decision 1); STA-3856.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { cloudflareResourcePlanOf } from "#core/functions/cloudflare-resource-plan-of.function";
import type { CloudflareResourceMember } from "#core/types/cloudflare-resource-member.type";
import type { CloudflareResourcePlan } from "#core/types/cloudflare-resource-plan.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import { readRunways } from "#node/functions/read-runways.function";

/** A string, or a `//` or block comment; strings are kept (the Workers deploy's own JSONC rule). */
const JSONC_TOKEN = /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

/** A JSON file's value, or a refusal naming it. */
function readJson(path: string, jsonc: boolean): unknown {
  const text = readFileSync(path, "utf8");
  const json = jsonc
    ? text
        .replaceAll(JSONC_TOKEN, (_, kept?: string) => kept ?? "")
        .replaceAll(/,(\s*[}\]])/g, "$1")
    : text;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    throw new RunwayInvalidError(path, [{ path: "", message: "Expected JSON" }]);
  }
}

/** gen's facts of a member, checked, or undefined when no export wrote them. */
function factsOf(path: string): WorkerBuildFacts | undefined {
  if (!existsSync(path)) return undefined;
  const result = WORKER_BUILD_FACTS_SCHEMA.safeParse(readJson(path, false));
  if (!result.success)
    throw new RunwayInvalidError(
      path,
      result.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    );
  return result.data;
}

/**
 * The repository's account resources in `environment`.
 *
 * @param root - the repository root.
 * @param environment - the runway environment (`staging`).
 * @param env - the run's environment, for bucket names a variable gives; `process.env` by default.
 * @throws RunwayUnresolvedError for an environment the root runway does not declare.
 * @throws RunwayInvalidError when the Workers target, a facts file or a wrangler.jsonc cannot be read, or the plan has
 *         problems (`cloudflareResourcePlanOf`).
 * @example
 * const plan = readCloudflareResourcePlan(repositoryRoot(process.cwd()), "staging");
 */
export function readCloudflareResourcePlan(
  root: string,
  environment: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): CloudflareResourcePlan {
  const runway = readRunways(root).root;
  // The root's environments are keyed by Runway's environment names; any other name is simply absent.
  if (
    (runway.environments as Readonly<Record<string, unknown>> | undefined)?.[environment] ===
    undefined
  )
    throw new RunwayUnresolvedError(`runway.yaml has no environment ${environment}`);
  const target = runway.targets?.["cloudflare-workers"];
  if (target === undefined) return { environment, resources: [] };
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(target);
  if (!parsed.success)
    throw new RunwayInvalidError(
      "runway.yaml",
      parsed.error.issues.map((issue) => ({
        path: ["targets", "cloudflare-workers", ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  const members: CloudflareResourceMember[] = Object.entries(parsed.data.members).map(
    ([key, settings]) => {
      if (settings.service !== undefined)
        return {
          key,
          settings,
          facts: factsOf(join(root, settings.path, WORKER_SERVICE_FILES.facts)),
        };
      const wrangler = join(root, settings.path, "wrangler.jsonc");
      return {
        key,
        settings,
        wrangler: existsSync(wrangler)
          ? (readJson(wrangler, true) as Record<string, unknown>)
          : undefined,
      };
    },
  );
  return cloudflareResourcePlanOf({ environment, members, env });
}
