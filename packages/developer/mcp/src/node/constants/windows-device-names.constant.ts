/**
 * Stackra file contract:
 * Purpose: `WINDOWS_DEVICE_NAMES`, the names Windows keeps for devices (`con`, `prn`, `aux`, `nul`, `com1` to `com9`,
 *          `lpt1` to `lpt9`): a file or folder by that name, with any extension, cannot be created or checked out
 *          there, so a generator refuses them as a member, a module or the stem of a generated file.
 * Boundary: data only; compared in lower case.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (review L7).
 */

/** The Windows device names, lower case. */
export const WINDOWS_DEVICE_NAMES: ReadonlySet<string> = new Set([
  "con",
  "prn",
  "aux",
  "nul",
  ...Array.from({ length: 9 }, (_, index) => `com${index + 1}`),
  ...Array.from({ length: 9 }, (_, index) => `lpt${index + 1}`),
]);
