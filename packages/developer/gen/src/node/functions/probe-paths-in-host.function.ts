/**
 * Stackra file contract:
 * Purpose: `probePathsInHost(root, host)`, the `probe_path_taken` refusals (`PROBE_PATH_TAKEN`) of routes elsewhere
 *          in the host app whose probe routes the member at `root` writes: another Stackra member's endpoint on
 *          `/healthz` or `/readyz` (from its committed `stackra.manifest.json`, any method) and a hand-written
 *          service's route there (an `api(...)` or `api.raw(...)` options object whose `path` is a probe path, in any
 *          `.ts` file of the host outside the Stackra members). They share the owner's path space, so the runtime's
 *          parser would refuse the duplicate at build time; gen refuses it first, naming the file.
 * Boundary: reads only. The scan skips `node_modules`, dot folders, the runtime's `encore.gen`, every `stackra-encore`
 *           (gen's own output, the owner's previous probe routes included) and the Stackra members' folders (their
 *           routes come from their manifests). The hand-written match is textual (`path: "/healthz"` with any quote),
 *           enough for the options object every runtime endpoint takes. The owner's own routes are `checkProbePaths`'.
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-11-30 and 2026-12-05); STA-3274 (review MEDIUM-2).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { PROBE_PATH_TAKEN } from "#core/constants/probe-path-taken.constant";
import { PROBE_PATHS } from "#core/constants/probe-paths.constant";
import type { GenError } from "#core/types/gen-error.type";
import { encoreHostMembers } from "#node/functions/encore-host-members.function";

/** Folders the hand-written scan never enters. */
const SKIPPED = new Set(["node_modules", "encore.gen", ENCORE_SERVICES_DIR]);

/** A route option on a probe path, in a hand-written endpoint's options object. */
const PROBE_ROUTE = new RegExp(
  `\\bpath\\s*:\\s*["'\`](${PROBE_PATHS.map((path) => path.replace("/", "\\/")).join("|")})["'\`]`,
  "g",
);

/** One refusal of a route on a probe path, its file relative to the member root. */
const refusal = (file: string, subject: string, route: string): GenError => ({
  code: PROBE_PATH_TAKEN.code,
  file,
  line: 0,
  column: 0,
  subject,
  message: `${route} of ${subject} sits on a probe path of this host app, where this service serves the health probes`,
  fix: PROBE_PATH_TAKEN.fix,
});

/**
 * The refusals of other routes on the probe paths of the host app at `host`.
 *
 * @param root - the probe owner's member root.
 * @param host - the host app's folder (`encoreHostOf`).
 * @example
 * probePathsInHost("/repo/services/shop", "/repo/services"); // [] unless another route sits on /healthz or /readyz
 */
export function probePathsInHost(root: string, host: string): GenError[] {
  const owner = resolve(root);
  const members = encoreHostMembers(host);
  const errors: GenError[] = [];
  // The other Stackra members: their committed endpoints.
  for (const member of members) {
    if (member === owner) continue;
    const manifest = join(member, "stackra.manifest.json");
    if (!existsSync(manifest)) continue;
    const { actions = [] } = JSON.parse(readFileSync(manifest, "utf8")) as {
      readonly actions?: readonly { readonly key?: unknown; readonly endpoint?: unknown }[];
    };
    for (const action of actions) {
      const endpoint = action.endpoint as { method?: unknown; path?: unknown } | undefined;
      if (
        typeof endpoint?.path === "string" &&
        (PROBE_PATHS as readonly string[]).includes(endpoint.path)
      )
        errors.push(
          refusal(
            relative(owner, manifest),
            String(action.key),
            `${String(endpoint.method)} ${endpoint.path}`,
          ),
        );
    }
  }
  // The hand-written services: every .ts file outside the members.
  const memberFolders = new Set(members);
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || SKIPPED.has(entry.name)) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (!memberFolders.has(path)) walk(path);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith(".ts")) continue;
      for (const match of readFileSync(path, "utf8").matchAll(PROBE_ROUTE))
        errors.push(
          refusal(relative(owner, path), relative(host, path), `the route on ${match[1] ?? ""}`),
        );
    }
  };
  walk(host);
  return errors;
}
