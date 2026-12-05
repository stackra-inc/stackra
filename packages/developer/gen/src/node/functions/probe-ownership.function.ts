/**
 * Stackra file contract:
 * Purpose: `probeOwnership(root)`, the file-reading side of the probe routes rule (`probeOwnerOf`): whether the service
 *          at `root` serves its app's `GET /healthz` and `GET /readyz`. A standalone service (no host `encore.app` above
 *          it, `encoreHostOf`) always does. A member of a host app does when it is the host's first member
 *          (`encoreHostMembers`, by path) or the member the root runway's `probes.service` names. With `probes.service`
 *          set, every host app in the repository is found (`hostAppsUnder`: each service member's `encoreHostOf`, the
 *          same detection a member's own run uses) so the key is checked against all of their members. A folder that is not a runtime service member (`isEncoreMember`: a package, an app, a
 *          worker, a v2 service with an authored `src/main.ts`) never owns the probes. `generate` sets the member IR's
 *          `probes` from `owns` and refuses a full run on `errors`.
 * Boundary: reads only: the root `runway.yaml` (beside `pnpm-workspace.yaml`, `repositoryRootOf`), the host apps'
 *           folders and each candidate's package.json and `stackra.config.ts`. The host-app walk skips `node_modules`,
 *           dot folders, the runtime's `encore.gen` and gen's `stackra-encore`, and stops at each member (members do
 *           not nest); a host app inside a package folder is found like any other. Runway's schema checks `probes.service`'s spelling at
 *           `stackra validate`; here a value that is not a string counts as unset.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes, one owner per app); ADR 0296 (the root
 *                     runway, `probes`); STA-3274.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

import { parse } from "yaml";

import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { folderKey } from "#core/functions/folder-key.function";
import { probeOwnerOf } from "#core/functions/probe-owner-of.function";
import type { GenError } from "#core/types/gen-error.type";
import { encoreHostMembers } from "#node/functions/encore-host-members.function";
import { encoreHostOf } from "#node/functions/encore-host-of.function";
import { isEncoreMember } from "#node/functions/is-encore-member.function";
import { repositoryRootOf } from "#node/functions/repository-root-of.function";

/** The root runway file, beside the workspace file. */
const RUNWAY_FILE = "runway.yaml";

/** Folders the host-app walk never enters. */
const SKIPPED = new Set(["node_modules", "encore.gen", ENCORE_SERVICES_DIR]);

/** `value[key]` when `value` is a mapping, else undefined. */
function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/**
 * A member folder as the rule sees it: its folder relative to `base` (the identity, readable in a refusal) and its
 * member key.
 */
const memberOf =
  (base: string) =>
  (folder: string): { readonly path: string; readonly key: string } => ({
    path: relative(base, folder) || ".",
    key: folderKey(basename(folder)),
  });

/**
 * Every host app under `repository`, found the way each member finds its own (`encoreHostOf`), so the two can never
 * disagree: each runtime service member's host, deduplicated, in walk order. The walk enters every folder (a package
 * folder too, since a host app may sit inside one) but not a member's, and skips `node_modules`, dot folders, the
 * runtime's `encore.gen` and gen's `stackra-encore`.
 */
function hostAppsUnder(repository: string): string[] {
  const hosts = new Set<string>();
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || SKIPPED.has(entry.name)) continue;
      const path = join(folder, entry.name);
      if (existsSync(join(path, "stackra.config.ts")) && existsSync(join(path, "package.json"))) {
        // A member: never entered (members do not nest); its host, when it has one, is a host app.
        const host = isEncoreMember(path) ? encoreHostOf(path, repository) : undefined;
        if (host !== undefined) hosts.add(host);
        continue;
      }
      walk(path);
    }
  };
  walk(repository);
  return [...hosts];
}

/**
 * Whether the service at `root` owns its app's probe routes, and the refusals of an unusable `probes.service`.
 *
 * @param root - the member root.
 * @example
 * probeOwnership("/repo/services/billing"); // { owner: "/repo/services/billing", owns: true, errors: [] }
 */
export function probeOwnership(root: string): {
  readonly owner?: string;
  readonly owns: boolean;
  readonly errors: readonly GenError[];
} {
  const member = resolve(root);
  if (!isEncoreMember(member)) return { owns: false, errors: [] };
  const repository = repositoryRootOf(member);
  const host = encoreHostOf(member, repository);
  const runway = repository === undefined ? undefined : join(repository, RUNWAY_FILE);
  const document =
    runway !== undefined && existsSync(runway)
      ? (parse(readFileSync(runway, "utf8")) as unknown)
      : undefined;
  const named = field(field(document, "probes"), "service");
  const toMember = memberOf(repository ?? dirname(member));
  return probeOwnerOf({
    member: toMember(member),
    ...(host === undefined ? {} : { app: encoreHostMembers(host).map(toMember) }),
    ...(typeof named === "string" && repository !== undefined
      ? {
          named,
          hostMembers: hostAppsUnder(repository).flatMap((app) =>
            encoreHostMembers(app).map(toMember),
          ),
        }
      : {}),
    runway: runway === undefined ? RUNWAY_FILE : relative(member, runway),
  });
}
