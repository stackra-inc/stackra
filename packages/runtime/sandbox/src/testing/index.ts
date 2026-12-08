/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/sandbox: the shared `SandboxHost` conformance suite
 *          (`runSandboxHostConformance`) every driver of the port runs (ADR 0543 Enforcement), until `stackra gen`
 *          writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Test code only; no production entry imports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0269; ADR 0543.
 */
export { SANDBOX_HOST_CONFORMANCE_CASES } from "#testing/constants/sandbox-host-conformance-cases.constant";
export { runSandboxHostConformance } from "#testing/functions/run-sandbox-host-conformance.function";
export type { SandboxHostConformanceOptions } from "#testing/types/sandbox-host-conformance-options.type";
export type { SandboxHostConformanceResult } from "#testing/types/sandbox-host-conformance-result.type";
