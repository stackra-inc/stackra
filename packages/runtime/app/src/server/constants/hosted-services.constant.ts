/**
 * Stackra file contract:
 * Purpose: `HOSTED_SERVICES`, the switch of a process that hosts some of an image's service members (STA-3273): the
 *          environment variable a self-hosted target sets on each container (`STACKRA_HOSTED_SERVICES`, a comma list of
 *          member keys). Runway's Compose target sets it to the one member each app service runs.
 * Boundary: data only; `isHostedService` and `checkHostedServices` read it. Unset, every member is hosted, as on a
 *           managed cloud and in dev; on a self-hosted image (`STACKRA_HOSTING=compose`) an unset list refuses to start
 *           unless the image bundles one member (round 6).
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the build folder); STA-3273.
 */

/** The hosted-services switch. */
export const HOSTED_SERVICES = Object.freeze({
  /** The environment variable a self-hosted target sets: the member keys this process hosts, comma-separated. */
  variable: "STACKRA_HOSTED_SERVICES",
  /**
   * The variable a self-hosted image carries (`STACKRA_HOSTING`, baked into each per-member image Runway builds, and set
   * again on each Compose service), so an unset list there refuses to start rather than hosting every member.
   */
  hostingVariable: "STACKRA_HOSTING",
  /** The value of `hostingVariable` on Runway's Compose target. */
  selfHosted: "compose",
});
