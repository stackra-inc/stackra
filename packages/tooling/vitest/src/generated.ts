/**
 * Stackra file contract:
 * Purpose: the `./generated` entry: `loadGeneratedConfig`, which an authored member `vitest.config.ts` merges instead of
 *          importing gen's `./.stackra/vitest.config` statically, so the config loads before `stackra gen` has run.
 * Boundary: re-exports only; it runs no tests itself.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5: generated tool configs); STA-2939.
 */
export { loadGeneratedConfig } from "./functions/load-generated-config.function.ts";
