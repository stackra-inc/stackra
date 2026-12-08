/**
 * Stackra file contract:
 * Purpose: `wfpScriptIdsOf`, the app id, the tenant id and the script name of a `cloudflare-wfp` deploy: each id is
 *          the settings' literal or, for `$NAME`, the value of that env var; the script name is the settings'
 *          template over `{app}`, `{tenant}` and `{environment}`.
 * Boundary: pure: `env` is passed in. An unset or malformed id, a `{tenant}` with no tenant, or a rendered name that
 *           is not a Workers script name refuses with one `RunwayInvalidError` naming the setting and the env var,
 *           never a value. With `lenient`, an unset `$NAME` renders as `$NAME` instead (a plan away from the job).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WfpScriptIds } from "#core/types/wfp-script-ids.type";

/** An id Cloudflare and the tags accept: lower-case letters, digits and dashes. */
const ID = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** A Workers script name: at most 63 lower-case letters, digits, dashes and underscores. */
const SCRIPT = /^[a-z0-9][a-z0-9_-]{0,62}$/;

/**
 * The ids of a deploy to `environment` under `settings`.
 *
 * @param settings - the parsed `targets.cloudflare-wfp` block.
 * @param env - the deploy job's environment.
 * @param environment - the deploy's environment (`production`).
 * @param lenient - render an unset `$NAME` as itself instead of refusing (for a plan).
 * @throws RunwayInvalidError naming every unset or malformed id and a script name Cloudflare would refuse.
 * @example
 * wfpScriptIdsOf(settings, { STACKRA_APP_ID: "shop-42" }, "production");
 * // { app: "shop-42", script: "shop-42-production" }
 */
export function wfpScriptIdsOf(
  settings: Pick<CloudflareWfpSettings, "ids" | "script">,
  env: Readonly<Record<string, string | undefined>>,
  environment: string,
  lenient = false,
): WfpScriptIds {
  const issues: RunwayIssue[] = [];
  const resolve = (reference: string, field: string): string => {
    if (!reference.startsWith("$")) return reference;
    const name = reference.slice(1);
    const value = env[name] ?? "";
    if (value === "") {
      if (!lenient)
        issues.push({
          path: `targets.cloudflare-wfp.ids.${field}`,
          message: `Set ${name} in the deploy job's environment`,
        });
      return reference;
    }
    if (!ID.test(value))
      issues.push({
        path: `targets.cloudflare-wfp.ids.${field}`,
        message: `${name} does not hold a lower-case id (letters, digits, dashes)`,
      });
    return value;
  };
  const app = resolve(settings.ids.app, "app");
  // The tenant's id, named `scope` outside @stackra/tenancy (ADR 0323, R-59); the settings key stays `ids.tenant`.
  const scope =
    settings.ids.tenant === undefined ? undefined : resolve(settings.ids.tenant, "tenant");
  if (settings.script.includes("{tenant}") && scope === undefined)
    issues.push({
      path: "targets.cloudflare-wfp.script",
      message: "the script name uses {tenant}: set ids.tenant",
    });
  const script = settings.script
    .replaceAll("{app}", app)
    .replaceAll("{tenant}", scope ?? "")
    .replaceAll("{environment}", environment);
  if (issues.length === 0 && !script.includes("$") && !SCRIPT.test(script))
    issues.push({
      path: "targets.cloudflare-wfp.script",
      message: `"${script}" is not a Workers script name: use at most 63 lower-case letters, digits, dashes and underscores`,
    });
  if (issues.length > 0) throw new RunwayInvalidError("deploy environment", issues);
  return { app, ...(scope === undefined ? {} : { scope }), script };
}
