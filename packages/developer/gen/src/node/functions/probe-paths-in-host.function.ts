/**
 * Stackra file contract:
 * Purpose: `probePathsInHost(root, host)`, the `probe_path_taken` refusals (`PROBE_PATH_TAKEN`) of routes elsewhere
 *          in the host app whose probe routes the member at `root` writes. Every member of a host app shares one path
 *          space, so the runtime's parser would refuse a duplicate at build time; gen refuses it first, naming the
 *          file. It reads three sources:
 *          1. another Stackra member's endpoints on `/healthz` or `/readyz`, from its committed `stackra.manifest.json`
 *             (any method);
 *          2. another Stackra member's committed endpoints file (`stackra-encore/**`, committed in a host app): every
 *             route it serves, its controllers included, which no manifest records; its own generated probe
 *             endpoints (`probeHealthz`, `probeReadyz`, left from a time it owned the probes) are not routes to move;
 *          3. a hand-written service's own source: the folders holding an `encore.service.ts` that are not Stackra
 *             members, their `.ts`, `.tsx` and `.mts` files, tests (`__tests__/`, `*.test.*`, `*.spec.*`) left out.
 *          A path matches with or without a trailing slash (`/healthz/`).
 * Boundary: reads only; never enters `node_modules`, dot folders or the runtime's `encore.gen`. Files outside the
 *           members and the hand-written services (a client, a test, a script that quotes `path: "/healthz"`) are never
 *           read, so they are never refused. The match is textual (`path: "/healthz"` with any quote): a path held in
 *           a constant (`path: HEALTH`) is out of scope and still meets the runtime's own duplicate-path refusal at
 *           build time (gen's README says so). The owner's own routes are `checkProbePaths`'.
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-11-30 and 2026-12-05); STA-3274 (review MEDIUM-2 and LOW-C).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { PROBE_PATH_TAKEN } from "#core/constants/probe-path-taken.constant";
import { PROBE_PATHS } from "#core/constants/probe-paths.constant";
import type { GenError } from "#core/types/gen-error.type";
import { encoreHostMembers } from "#node/functions/encore-host-members.function";

/** A probe path, with or without a trailing slash, as one alternation (`\/healthz|\/readyz`). */
const PROBES = PROBE_PATHS.map((path) => path.replace("/", "\\/")).join("|");

/** A route option on a probe path in an endpoint's options object, its trailing slash optional. */
const PROBE_ROUTE = new RegExp(`\\bpath\\s*:\\s*["'\`](${PROBES})\\/?["'\`]`, "g");

/** A generated endpoint (`export const name = api(` or `api.raw(`) and the path in its options object. */
const GENERATED_ROUTE = new RegExp(
  `export const (\\w+) = api(?:\\.raw)?(?:<[^>]*>)?\\(\\s*\\{[^}]*?\\bpath\\s*:\\s*"(${PROBES})\\/?"`,
  "g",
);

/** The endpoints gen writes for the probes themselves: never a route to move. */
const OWN_PROBE_ENDPOINTS = new Set(["probeHealthz", "probeReadyz"]);

/** The source files of a hand-written service: TypeScript, not a test. */
const SOURCE = /\.(?:ts|tsx|mts)$/;
const TEST = /\.(?:test|spec)\.[cm]?tsx?$/;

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

/** Whether `path` is a probe path, with or without a trailing slash. */
const isProbePath = (path: string): boolean =>
  (PROBE_PATHS as readonly string[]).includes(path.replace(/(.)\/$/, "$1"));

/** Every file under `folder` whose name `keep` accepts, skipping `node_modules`, dot folders, `encore.gen` and tests. */
function filesUnder(folder: string, keep: (name: string) => boolean): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    if (
      entry.name.startsWith(".") ||
      ["node_modules", "encore.gen", "__tests__"].includes(entry.name)
    )
      return [];
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return filesUnder(path, keep);
    return entry.isFile() && keep(entry.name) ? [path] : [];
  });
}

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
  for (const member of members) {
    if (member === owner) continue;
    // The probe paths this member's manifest already reported, so its endpoints file does not report them twice.
    const reported = new Set<string>();
    // 1. Its committed endpoints.
    const manifest = join(member, "stackra.manifest.json");
    if (existsSync(manifest)) {
      const { actions = [] } = JSON.parse(readFileSync(manifest, "utf8")) as {
        readonly actions?: readonly { readonly key?: unknown; readonly endpoint?: unknown }[];
      };
      for (const action of actions) {
        const endpoint = action.endpoint as { method?: unknown; path?: unknown } | undefined;
        if (typeof endpoint?.path === "string" && isProbePath(endpoint.path)) {
          reported.add(endpoint.path.replace(/(.)\/$/, "$1"));
          errors.push(
            refusal(
              relative(owner, manifest),
              String(action.key),
              `${String(endpoint.method)} ${endpoint.path}`,
            ),
          );
        }
      }
    }
    // 2. Its committed endpoints file: controllers too, which its manifest does not record.
    for (const file of filesUnder(join(member, ENCORE_SERVICES_DIR), (name) => name === "api.ts"))
      for (const [, name = "", path = ""] of readFileSync(file, "utf8").matchAll(GENERATED_ROUTE))
        if (!OWN_PROBE_ENDPOINTS.has(name) && !reported.has(path))
          errors.push(
            refusal(
              relative(owner, file),
              `${relative(host, member)}#${name}`,
              `the route on ${path}`,
            ),
          );
  }
  // 3. The hand-written services' own source: each folder with an `encore.service.ts` that is not a Stackra member.
  const memberFolders = new Set(members);
  const services: string[] = [];
  const findServices = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      if (["node_modules", "encore.gen", ENCORE_SERVICES_DIR].includes(entry.name)) continue;
      const path = join(folder, entry.name);
      if (memberFolders.has(path)) continue;
      if (existsSync(join(path, "encore.service.ts"))) services.push(path);
      else findServices(path);
    }
  };
  findServices(host);
  for (const service of services)
    for (const file of filesUnder(service, (name) => SOURCE.test(name) && !TEST.test(name)))
      for (const match of readFileSync(file, "utf8").matchAll(PROBE_ROUTE))
        errors.push(
          refusal(relative(owner, file), relative(host, file), `the route on ${match[1] ?? ""}`),
        );
  return errors;
}
