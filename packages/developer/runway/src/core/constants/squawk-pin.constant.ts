/**
 * Stackra file contract:
 * Purpose: `SQUAWK_PIN`, the one Squawk release the app's Quality Gate lints migrations with, as a mise tool spec
 *          (`github:sbdchd/squawk@2.71.0`, the version the template's hand-written gate ran). The generated GitHub
 *          workflow installs exactly this spec (`GITHUB_CI_PINS.tools`), and `stackra check`'s `migrations` phase runs
 *          Squawk through `mise exec <spec>`, so CI and a terminal lint with the same rules even when the app's
 *          mise.toml does not pin Squawk. A new upstream rule therefore never turns a gate red without a change here.
 * Boundary: data only. Changing it changes every app's generated workflow and lint at the next CLI upgrade, so a change
 *           is a release note.
 * Runtime: isomorphic
 * Governing contract: ADR 0019 (pinned tools); ADR 0027 (the toolchain through mise); ADR 0159 (decision 3: Squawk);
 *                     the review of STA-3278 (M2: Squawk was installed unpinned).
 */

/** Squawk's mise tool spec, pinned. */
export const SQUAWK_PIN = "github:sbdchd/squawk@2.71.0";
