/**
 * Stackra file contract:
 * Purpose: `hostedServicesOf(env)`, the member keys `STACKRA_HOSTED_SERVICES` lists (STA-3273): the comma list split,
 *          each name trimmed, empty names dropped. Shared by `isHostedService` and `checkHostedServices`, so the two
 *          never read the variable differently.
 * Boundary: pure over the given environment; an unset or empty variable is an empty list.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05); STA-3273.
 */
import { HOSTED_SERVICES } from "#server/constants/hosted-services.constant";

/**
 * The listed member keys.
 *
 * @param env - the environment to read.
 * @example
 * hostedServicesOf({ STACKRA_HOSTED_SERVICES: "digest, example" }); // ["digest", "example"]
 */
export function hostedServicesOf(env: Readonly<Record<string, string | undefined>>): string[] {
  return (env[HOSTED_SERVICES.variable] ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}
