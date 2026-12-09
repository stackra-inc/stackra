/**
 * Stackra file contract:
 * Purpose: `ERROR_RATCHET_RULES`, the lint rules `stackra error-ratchet` counts per member and holds to the baseline:
 *          the two house rules of ADR 0232's enforcement (`no-raw-throw`, `no-silent-catch`), which the oxlint preset
 *          keeps off while the debt is burned down.
 * Boundary: data only. A rule leaves this list when every member's baseline for it is zero and the preset turns it on
 *           at error.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 3; enforcement amendment of 2026-12-09); STA-3950; STA-3959.
 */
import type { ErrorRatchetRule } from "#node/error-ratchet/types/error-ratchet-rule.type";

/** The page every finding links to. */
const DOCS = "https://docs.stackra.figentra.com/adr/0232-stackra-errors-package";

/** The rules the error ratchet holds, in report order. */
export const ERROR_RATCHET_RULES: readonly ErrorRatchetRule[] = [
  {
    name: "no-raw-throw",
    oxlint: "stackra/no-raw-throw",
    fix: `throw a Refusal (XError.create(...)) or BootError.create(...), not a raw Error, TypeError, RangeError or string (${DOCS})`,
  },
  {
    name: "no-silent-catch",
    oxlint: "stackra/no-silent-catch",
    fix: `rethrow, report, log or count the caught error, or write \`// stackra-allow-silent-catch: <reason>\` (${DOCS})`,
  },
];
