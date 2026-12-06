/**
 * Stackra file contract:
 * Purpose: `workerSmokeCheck(runway)`, the doctor row `Worker smoke checks`: an upgrade hint for 0.34.0, whose
 *          `cloudflare-workers` provider refuses a Worker member with no smoke check before anything ships (the
 *          version-proof change). It reads the root runway's `targets.cloudflare-workers.members` and warns with the
 *          key of each member whose `smoke` list is missing or empty, so an app finds the break on its machine
 *          instead of in a failed deploy. A runway with no Worker members gets no row; one where every member has a
 *          smoke check gets an `ok` row.
 * Boundary: pure; the runway is read loosely (`readRunway` and the provider check its shape elsewhere), and only
 *           member keys and the presence of `smoke` are read: no URL, bearer variable or other value is printed.
 *           The row warns and never fails: a deploy concern must not stop `stackra doctor` or `stackra dev` locally.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3: the provider verify); STA-2786 (the Worker version proof); ADR 0013
 *                     (decision 5: the upgrade note of each breaking release); STA-2877 (launch items A27 and E7:
 *                     the 0.33 to 0.34 upgrade path).
 */
import type { DoctorResult } from "#node/doctor/types/doctor-result.type";

/** The name of the row, also its key in `doctorGroup`. */
const WORKER_SMOKE_CHECK_NAME = "Worker smoke checks";

/** Why a missing smoke check matters, closing the row's detail. */
const REFUSED = "(from 0.34.0 a Worker deploy without one is refused)";

/** A plain object, or an empty one. */
const mapping = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * The doctor row of the Worker members' smoke checks, or undefined when the root runway deploys no Worker.
 *
 * @param runway - the root runway.yaml, as parsed (`DoctorWorkspace.runway`); undefined when there is none.
 * @example
 * workerSmokeCheck({ targets: { "cloudflare-workers": { members: { web: { path: "apps/web" } } } } })?.status; // "warn"
 */
export function workerSmokeCheck(runway: unknown): DoctorResult | undefined {
  const target = mapping(mapping(mapping(runway)["targets"])["cloudflare-workers"]);
  const members = mapping(target["members"]);
  const keys = Object.keys(members);
  if (keys.length === 0) return undefined;
  const missing = keys.filter((key) => {
    const smoke = mapping(members[key])["smoke"];
    return !Array.isArray(smoke) || smoke.length === 0;
  });
  if (missing.length === 0) return { name: WORKER_SMOKE_CHECK_NAME, status: "ok" };
  return {
    name: WORKER_SMOKE_CHECK_NAME,
    status: "warn",
    detail: `no smoke check: ${missing.join(", ")} ${REFUSED}`,
    fix:
      "add a `smoke` list (an HTTPS URL that answers 2xx) under " +
      "targets.cloudflare-workers.members.<key> in the root runway, and make each Worker " +
      "send its version id in `x-stackra-version` (or answer GET /-/version and set " +
      "`versionProof: route`): see the Upgrade to 0.34 note, change 18",
  };
}
