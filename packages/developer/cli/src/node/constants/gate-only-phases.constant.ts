/**
 * Stackra file contract:
 * Purpose: `GATE_ONLY_PHASES`, the `stackra check` phases that run only when named: by `stackra gates` (whose preset
 *          names every gate) or by `--only`. Plain `stackra check`, `validate` and `verify` leave them out, so an app's
 *          existing checks run as before (STA-3633 exit criterion: old projects are not gated). Today that is `design`:
 *          the board checker is a separate tool (`stackra-design-check`) that CI fails closed on when it is not
 *          installed, so running it by default would turn every app with a `boards/` folder red on upgrade.
 * Boundary: data only; names from `CHECK_PHASES`. Unlike `OPT_IN_PHASES`, `--with-tests` does not add them.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (the gates run by the runner; old projects' checks unchanged).
 */

/** The phases only `stackra gates` or `--only` runs. */
export const GATE_ONLY_PHASES: readonly string[] = ["design"];
