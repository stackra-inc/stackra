/**
 * Stackra file contract:
 * Purpose: `CONSOLE_PRESETS`, the presets of the console line: `console` (the tenant's staff, the full chrome) and
 *          `portal` (a business buyer's, a supplier's or a family's portal: its own realm, the minimal chrome). A root
 *          runway surface picks one with `preset` (ADR 0436 decision 10); none is `console`.
 * Boundary: data only; `presetOf` reads it. A new preset is a line change; an app never ships one.
 * Runtime: browser
 * Governing contract: ADR 0436 (decision 10); ADR 0437 (decision 3: the startup record carries the preset).
 */
import type { ConsolePreset } from "#src/types/console-preset.type";

/** The console line's presets, by key. */
export const CONSOLE_PRESETS: Readonly<Record<string, ConsolePreset>> = Object.freeze({
  console: { realm: "tenant", chrome: "full" },
  portal: { realm: "portal", chrome: "minimal" },
});
