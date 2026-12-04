/**
 * Stackra file contract:
 * Purpose: `probeOwnerOf`, the rule that picks the one service of an app that serves the probe routes (`/healthz`,
 *          `/readyz`; `PROBE_PATHS`). Paths are app-wide to the service runtime (two services of one app cannot both
 *          declare `GET /readyz`), so exactly one service owns them:
 *          1. an app with one service: that service;
 *          2. several services: the first in the app's own declared order (`pnpm-workspace.yaml`'s `packages`, as
 *             `probeOwnership` reads it), unless
 *          3. the root runway names another in `probes.service`; a name that is no service of the app is refused as
 *             `probe_service_unknown` (`PROBE_SERVICE_UNKNOWN`), and then no service owns them, so a refused run never
 *             writes the routes into the wrong service.
 *          A member the declared order leaves out (no workspace file above it, or no glob that matches it) still counts
 *          as a service of the app, after the declared ones, so a lone service always owns its probes.
 * Boundary: pure; the caller reads the files (`probeOwnership`) and passes the member keys in declared order and the
 *           named service, if any. The refusal's message never names the service runtime's vendor (plan item A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05: one service owns the probe routes; amendment of 2026-11-30,
 *                     rule 6: HTTP paths are app-wide); ADR 0296 (the root runway); the owner's standing order "apply
 *                     all recommendations" (2026-12-04) for the rule; STA-3274.
 */
import { PROBE_SERVICE_UNKNOWN } from "#core/constants/probe-service-unknown.constant";
import type { GenError } from "#core/types/gen-error.type";

/**
 * Which service of the app owns the probe routes, and whether `member` is it.
 *
 * @param input - `member`: the running service's key; `services`: the app's service keys in declared order; `named`:
 *                the root runway's `probes.service`, when set; `runway`: the root runway's path relative to the
 *                member root, for the refusal's `file`.
 * @returns `owner`: the owning service's key (absent when the named one is unknown); `owns`: whether `member` is it;
 *          `errors`: the `probe_service_unknown` refusal, or none.
 * @example
 * probeOwnerOf({ member: "billing", services: ["stock", "billing"], runway: "../../runway.yaml" }).owns; // false
 * probeOwnerOf({ member: "billing", services: ["stock", "billing"], named: "billing", runway: "../../runway.yaml" }).owns; // true
 */
export function probeOwnerOf(input: {
  readonly member: string;
  readonly services: readonly string[];
  readonly named?: string;
  readonly runway: string;
}): { readonly owner?: string; readonly owns: boolean; readonly errors: readonly GenError[] } {
  const { member, named, runway } = input;
  // The running member is a service of the app even when the declared order misses it: after the declared ones.
  const services = input.services.includes(member) ? input.services : [...input.services, member];
  if (named !== undefined && !services.includes(named)) {
    const listed = services.join(", ");
    return {
      owns: false,
      errors: [
        {
          code: PROBE_SERVICE_UNKNOWN.code,
          file: runway,
          line: 0,
          column: 0,
          subject: PROBE_SERVICE_UNKNOWN.key,
          message:
            `\`${PROBE_SERVICE_UNKNOWN.key}\` in the root runway.yaml names \`${named}\`, which is not a service of ` +
            `this app (its services: ${listed})`,
          fix:
            `set \`${PROBE_SERVICE_UNKNOWN.key}\` to one of ${listed}, or delete it so the first service ` +
            `(${services[0] ?? member}) serves /healthz and /readyz`,
        },
      ],
    };
  }
  // `services` always holds `member`, so the first entry exists; `member` only satisfies the index type.
  const owner = named ?? services[0] ?? member;
  return { owner, owns: owner === member, errors: [] };
}
