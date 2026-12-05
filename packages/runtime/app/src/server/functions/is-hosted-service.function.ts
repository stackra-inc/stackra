/**
 * Stackra file contract:
 * Purpose: `isHostedService(member, env?)`, whether this process hosts service `member` (STA-3273). The engine bundles
 *          every member of a host app into each image, so each member's module code runs in every process; a process
 *          that does not host a member must not boot it, connect its database, or start its scheduler or queue worker,
 *          or two members would share the process-wide database connection. A self-hosted target names the members a
 *          container hosts in `STACKRA_HOSTED_SERVICES` (comma-separated member keys).
 * Boundary: reads the variable once per call; unset or empty, every member is hosted (a managed cloud, `stackra dev`).
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05); STA-3273.
 */
import { HOSTED_SERVICES } from "#server/constants/hosted-services.constant";

/**
 * Whether this process hosts `member`.
 *
 * @param member - the member key (`digest`), as the wiring names it.
 * @param env - the environment to read; the process environment when absent.
 * @example
 * isHostedService("digest", { STACKRA_HOSTED_SERVICES: "digest" }); // true
 * isHostedService("example", { STACKRA_HOSTED_SERVICES: "digest" }); // false
 * isHostedService("example", {}); // true: no list, every member
 */
export function isHostedService(
  member: string,
  // oxlint-disable-next-line stackra/no-raw-env -- a deploy-time switch read before any container exists
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const list = (env[HOSTED_SERVICES.variable] ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
  return list.length === 0 || list.includes(member);
}
