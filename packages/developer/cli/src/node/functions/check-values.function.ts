/**
 * Stackra file contract:
 * Purpose: `checkValues(flags, json)`, the shared check flags by the option names the check body reads (`with-tests`,
 *          `keep-going`, `allow-skip`), for `runBody`. Under the console's `--json`, `--list` gets `json` too, so the
 *          steps print as the array `runCheckPreset` reads back; a check run keeps its text and reports its data.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 7); STA-2883; STA-2924.
 */
import type { CheckOptionSet } from "#node/option-sets/check.option-set";

/**
 * The body values of `flags`.
 *
 * @example
 * runBody(io, BODY, { values: checkValues(this.flags, io.json) });
 */
export function checkValues(
  flags: CheckOptionSet,
  json = false,
): Readonly<Record<string, string | boolean | undefined>> {
  return {
    fix: flags.fix,
    affected: flags.affected,
    only: flags.only,
    skip: flags.skip,
    format: flags.format,
    base: flags.base,
    "with-tests": flags.withTests,
    "keep-going": flags.keepGoing,
    list: flags.list,
    "allow-skip": flags.allowSkip,
    json: json && flags.list,
  };
}
