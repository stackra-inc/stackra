/**
 * Stackra file contract:
 * Purpose: `wfpOwnerIssuesOf`, the ownership check of a `cloudflare-wfp` deploy or removal (ADR 0542 amendment of
 *          2026-12-08, STA-3622): before the destination replaces, re-tags or removes the user Worker its script name
 *          points at, the live script's own tags must name the same app, environment and tenant. One dispatch
 *          namespace holds every tenant's apps, and a script name is a template over dash-joined ids, so two
 *          different apps can render the same name (tenant `a-b` with app `c` and tenant `a` with app `b-c` both give
 *          `a-b-c-production`), and a template with no `{environment}` gives staging and production one name. Without
 *          this check one tenant's deploy would silently replace, or its removal delete, another tenant's Worker.
 * Boundary: pure. It reads only the live script's tags (`WFP_TAGS` prefixes) and the deploy's ids; it answers the
 *           issues and never throws, so the provider refuses with one `RunwayInvalidError` before anything is built,
 *           uploaded or removed. No live script means no issue (a first deploy). A live script with no `app-` tag was
 *           not uploaded by this destination and is refused too. A live script with no `tenant-` tag is accepted for
 *           a deploy that names a tenant (an app that gained `ids.tenant` later keeps its Worker); a live `tenant-`
 *           tag that differs, or one a tenant-less deploy does not hold, is refused. Ids and tags carry no secret, so
 *           the messages may name them.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08); STA-3622.
 */
import { WFP_TAGS } from "#core/constants/wfp-tags.constant";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WfpScript } from "#core/types/wfp-script.type";
import type { WfpScriptIds } from "#core/types/wfp-script-ids.type";

/** Where the refusals point: the script name template is what makes two owners share a name. */
const PATH = "targets.cloudflare-wfp.script";

/** The values of every tag of `tags` that starts with `prefix`. */
function valuesOf(tags: readonly string[], prefix: string): string[] {
  return tags.filter((tag) => tag.startsWith(prefix)).map((tag) => tag.slice(prefix.length));
}

/**
 * The reasons the live script `live` is not the deploy's own to replace or remove; empty when it is (or there is none).
 *
 * @param live - the live script of the rendered name, or `null` when there is none.
 * @param ids - the deploy's app id, tenant id (`scope`) and script name (`wfpScriptIdsOf`).
 * @param environment - the deploy's environment (`production`).
 * @example
 * wfpOwnerIssuesOf({ id: "a-b-c-production", tags: ["tenant-a-b", "app-c", "env-production"], classes: [] },
 *   { app: "b-c", scope: "a", script: "a-b-c-production" }, "production");
 * // [{ path: "targets.cloudflare-wfp.script", message: "… belongs to app c …" }, { …tenant a-b… }]
 */
export function wfpOwnerIssuesOf(
  live: Pick<WfpScript, "tags"> | null,
  ids: WfpScriptIds,
  environment: string,
): RunwayIssue[] {
  if (live === null) return [];
  const issues: RunwayIssue[] = [];
  const name = ids.script;

  const apps = valuesOf(live.tags, WFP_TAGS.app);
  if (apps.length === 0)
    issues.push({
      path: PATH,
      message: `the live script ${name} carries no ${WFP_TAGS.app} tag, so this destination did not upload it: remove it or change the script template`,
    });
  else if (apps.some((app) => app !== ids.app))
    issues.push({
      path: PATH,
      message: `the live script ${name} belongs to app ${apps.join(", ")}, not ${ids.app}: change the script template so each app has its own name`,
    });

  const environments = valuesOf(live.tags, WFP_TAGS.environment);
  if (environments.some((value) => value !== environment))
    issues.push({
      path: PATH,
      message: `the live script ${name} belongs to environment ${environments.join(", ")}, not ${environment}: put {environment} in the script template`,
    });

  // The platform's tenant is named `scope` outside @stackra/tenancy (ADR 0323, R-59); the tag keeps `tenant-`.
  const scopes = valuesOf(live.tags, WFP_TAGS.tenant);
  if (scopes.some((scope) => scope !== ids.scope))
    issues.push({
      path: PATH,
      message: `the live script ${name} belongs to tenant ${scopes.join(", ")}, not ${ids.scope ?? "(no tenant)"}: put {tenant} in the script template`,
    });

  return issues;
}
