/**
 * Stackra file contract:
 * Purpose: `HOSTED_SERVICES`, the switch of a process that hosts some of an image's service members (STA-3273): the
 *          environment variable a self-hosted target sets on each container (`STACKRA_HOSTED_SERVICES`, a comma list of
 *          member keys). Runway's Compose target sets it to the one member each app service runs.
 * Boundary: data only; `isHostedService` reads it. Unset, every member is hosted, as on a managed cloud and in dev.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05: the build folder); STA-3273.
 */

/** The hosted-services switch. */
export const HOSTED_SERVICES = Object.freeze({
  /** The environment variable a self-hosted target sets: the member keys this process hosts, comma-separated. */
  variable: "STACKRA_HOSTED_SERVICES",
});
