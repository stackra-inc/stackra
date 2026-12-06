/**
 * Stackra file contract:
 * Purpose: `probeOwnerOf`, the rule that picks which service of an app serves the probe routes (`/healthz`, `/readyz`;
 *          `PROBE_PATHS`). Paths are unique within one runtime app only, so the rule is per app:
 *          1. a standalone service (its own app, `encore.app` at its root: ADR 0091, amendment of 2026-11-09) always
 *             serves its own probes;
 *          2. the members of one host app (an `encore.app` above them: amendment of 2026-11-30) share one path space,
 *             so exactly one of them does: the first member in the host's order (`encoreHostMembers`, by path), unless
 *          3. the root runway's `probes.service` names another member of that host app by its member key. The key must
 *             name exactly one member of a host app in the repository: a key no host-app member has (a standalone
 *             service's included) is `probe_service_unknown`, a key members of two host apps share is
 *             `probe_service_ambiguous`; either refusal leaves every service of the run without the routes. A host app
 *             the key does not point into keeps its first member. Members are told apart by their folder path, never
 *             by key alone, so two folders with one name never both own the routes.
 * Boundary: pure; `probeOwnership` reads the files and passes the members. The refusals never name the service
 *           runtime's vendor (plan item A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the probe routes, one owner per app); ADR 0296 (the root
 *                     runway); the owner's standing order "apply all recommendations" (2026-12-04); STA-3274.
 */
import { PROBE_SERVICE_UNKNOWN } from "#core/constants/probe-service-unknown.constant";
import type { GenError } from "#core/types/gen-error.type";

/** One service member: its folder (the identity) and its member key (what `probes.service` names). */
interface ProbeMember {
  readonly path: string;
  readonly key: string;
}

/**
 * Whether `member` serves its app's probe routes, and the refusal of a `probes.service` that names no single member of
 * a host app.
 *
 * @param input - `member`: the running service; `app`: the members of its host app in host order, or undefined for a
 *                standalone service; `hostMembers`: every host-app member in the repository (read only when `named` is
 *                set); `named`: the root runway's `probes.service`; `runway`: the root runway's path relative to the
 *                member root, for the refusal's `file`.
 * @returns `owner`: the owning member's folder; `owns`: whether `member` is it; `errors`: the refusals.
 * @example
 * probeOwnerOf({ member: shop, runway: "../../runway.yaml" }).owns; // true: a standalone service
 */
export function probeOwnerOf(input: {
  readonly member: ProbeMember;
  readonly app?: readonly ProbeMember[];
  readonly hostMembers?: readonly ProbeMember[];
  readonly named?: string;
  readonly runway: string;
}): { readonly owner?: string; readonly owns: boolean; readonly errors: readonly GenError[] } {
  const { member, app, named, runway } = input;
  if (named !== undefined) {
    const hostMembers = input.hostMembers ?? [];
    const matches = hostMembers.filter(({ key }) => key === named);
    if (matches.length !== 1) {
      const keys = [...new Set(hostMembers.map(({ key }) => key))];
      const listed = keys.join(", ");
      const unknown = matches.length === 0;
      // With no host app at all the key has nothing to choose: deleting it is the only fix.
      const noHost = keys.length === 0;
      return {
        owns: false,
        errors: [
          {
            code: unknown ? PROBE_SERVICE_UNKNOWN.code : PROBE_SERVICE_UNKNOWN.ambiguous,
            file: runway,
            line: 0,
            column: 0,
            subject: PROBE_SERVICE_UNKNOWN.key,
            message: noHost
              ? `\`${PROBE_SERVICE_UNKNOWN.key}\` in the root runway.yaml names \`${named}\`, but no service of this ` +
                "repository sits in a host app, so the key has nothing to choose: every standalone service serves " +
                "its own probes"
              : unknown
                ? `\`${PROBE_SERVICE_UNKNOWN.key}\` in the root runway.yaml names \`${named}\`, which is no member of a ` +
                  `host app (host-app members: ${listed}); a standalone service always serves its own probes`
                : `\`${PROBE_SERVICE_UNKNOWN.key}\` in the root runway.yaml names \`${named}\`, a member key of ` +
                  `${matches.length} host apps (${matches.map(({ path }) => path).join(", ")})`,
            fix: noHost
              ? `delete \`${PROBE_SERVICE_UNKNOWN.key}\` from the root runway.yaml`
              : unknown
                ? `set \`${PROBE_SERVICE_UNKNOWN.key}\` to a host-app member (${listed}), or delete it so each host ` +
                  "app's first member serves /healthz and /readyz"
                : "rename one of the member folders so the key names one member, or delete the key",
          },
        ],
      };
    }
  }
  // A standalone service is its own app: it always serves its own probes.
  if (app === undefined) return { owner: member.path, owns: true, errors: [] };
  // Inside a host app: the named member when it is one of this app's, else the first member. `app` lists `member`;
  // `member` only satisfies the index type.
  const owner =
    app.find(({ key }) => named !== undefined && key === named)?.path ??
    app[0]?.path ??
    member.path;
  return { owner, owns: owner === member.path, errors: [] };
}
