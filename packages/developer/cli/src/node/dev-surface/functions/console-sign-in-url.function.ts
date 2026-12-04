/**
 * Stackra file contract:
 * Purpose: `consoleSignInUrl(origin, code)`, the console URL `stackra dev` prints: the code from `devSignInCodes` in
 *          its fragment (`#stackra-dev-code=…`), which the browser never sends to a server and the console line reads
 *          and strips (`exchangeDevCode`); the bare origin when no code was issued (under `--tunnel`).
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 5); the console line's `DEV_SIGN_IN.fragment` (templates/console).
 */

/** The fragment key the console line reads (`DEV_SIGN_IN.fragment` in templates/console). */
const FRAGMENT = "stackra-dev-code";

/**
 * The console URL that signs the developer in: the code in the fragment, which the browser never sends to a server.
 *
 * @example
 * consoleSignInUrl("http://127.0.0.1:3710/", "abc"); // "http://127.0.0.1:3710/#stackra-dev-code=abc"
 */
export function consoleSignInUrl(origin: string, code: string | undefined): string {
  return code === undefined ? origin : `${origin}#${FRAGMENT}=${encodeURIComponent(code)}`;
}
