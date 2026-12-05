/**
 * Stackra file contract:
 * Purpose: `checkProbePaths(ir, manifest)`, the refusal of a route of the probe-owning service that sits on a probe
 *          path (`PROBE_PATHS`): its own and its hosted packages' actions and queries with an endpoint (adopted
 *          routes included, since they are manifest endpoints) and its controllers, any method, as
 *          `probe_path_taken` (`PROBE_PATH_TAKEN`). Gen writes `GET /healthz` and `GET /readyz` into the owner's
 *          endpoints file, so a second route there would be a duplicate path.
 * Boundary: pure; reads the same list the endpoints file is written from (`encoreAdapterTargets`). Runs only for the
 *           owner (`ir.probes`); another member's or a hand-written service's route in the same host app is
 *           `probePathsInHost`'s. A path matches with or without a trailing slash (`/healthz/`); a wildcard controller
 *           (`/api/*`) is not a probe path.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes); ADR 0294 (decision 22: a refusal carries
 *                     its fix); STA-3274 (review MEDIUM-2).
 */
import type { StackraManifest } from "@stackra/contracts";

import { PROBE_PATH_TAKEN } from "#core/constants/probe-path-taken.constant";
import { PROBE_PATHS } from "#core/constants/probe-paths.constant";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The probe paths, as a set for the lookups below. */
const PROBES: ReadonlySet<string> = new Set(PROBE_PATHS);

/** Whether `path` is a probe path, with or without a trailing slash (`/healthz/`). */
const isProbePath = (path: string): boolean => PROBES.has(path.replace(/(.)\/$/, "$1"));

/** One refusal of the owner's `route` (`GET /readyz`) of `subject`, declared in `file`. */
function refusal(subject: string, file: string, route: string): GenError {
  return {
    code: PROBE_PATH_TAKEN.code,
    file,
    line: 0,
    column: 0,
    subject,
    message: `${route} of ${subject} sits on a probe path: this service serves the app's health probes there`,
    fix: PROBE_PATH_TAKEN.fix,
  };
}

/**
 * The `probe_path_taken` refusals of the probe owner's own routes; none for a member that does not own the probes.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`, whose entries carry the derived endpoints.
 * @example
 * checkProbePaths({ ...ir, probes: true }, manifest); // [] unless a route sits on /healthz or /readyz
 */
export function checkProbePaths(ir: MemberIR, manifest: StackraManifest): GenError[] {
  if (ir.probes !== true) return [];
  const targets = encoreAdapterTargets(ir, manifest);
  /** The member file that declares `name`, else the package (or specifier) it comes from. */
  const fileOf = (name: string, from: string): string =>
    ir.classes.find((declared) => declared.name === name)?.file ?? from;
  return [
    ...targets.actions
      .filter(({ path }) => isProbePath(path))
      .map(({ key, method, path, className, importPath }) =>
        refusal(key, fileOf(className, importPath), `${method} ${path}`),
      ),
    ...targets.controllers
      .filter(({ path }) => isProbePath(path))
      .map(({ name, from, path }) => refusal(name, fileOf(name, from), `* ${path}`)),
  ];
}
