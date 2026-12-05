/**
 * Stackra file contract:
 * Purpose: `presetOf(record)`, the console preset a page runs: the startup record's `preset`, `console` when it names
 *          none. A preset this line does not offer is refused, never guessed, since its realm decides who signs in.
 * Boundary: pure.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 10); ADR 0437 (decision 3).
 */
import { CONSOLE_PRESETS } from "#src/constants/console-presets.constant";
import type { ConsolePreset } from "#src/types/console-preset.type";
import type { StartupRecord } from "#src/types/startup-record.type";

/**
 * The page's preset.
 *
 * @throws Error naming a preset this console line does not offer.
 * @example
 * presetOf({ ...record, preset: "portal" }).realm; // "portal"
 */
export function presetOf(record: Pick<StartupRecord, "preset">): ConsolePreset {
  const key = record.preset ?? "console";
  // `Object.hasOwn`, not `in`: a preset named `constructor` must not read the prototype.
  const preset = Object.hasOwn(CONSOLE_PRESETS, key) ? CONSOLE_PRESETS[key] : undefined;
  if (preset === undefined)
    throw new Error(
      `This console line offers no ${key} preset (${Object.keys(CONSOLE_PRESETS).join(", ")})`,
    );
  return preset;
}
