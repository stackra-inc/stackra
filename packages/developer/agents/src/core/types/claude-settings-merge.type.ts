/**
 * Stackra file contract:
 * Purpose: `ClaudeSettingsMerge`, what `mergeClaudeSettings` returns: the settings with the kit's floor in them, and
 *          one line for each thing it had to add (`deny <rule>`, `ask <rule>`, `hook <matcher> runs <guard>`).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import type { ClaudeSettings } from "#core/types/claude-settings.type";

/** The merge's outcome; `missing` is empty when the settings already met the floor. */
export type ClaudeSettingsMerge = {
  /** The merged settings (a new object; the input is never changed). */
  readonly settings: ClaudeSettings;

  /** What was added, in order: deny rules, then ask rules, then the hook groups. */
  readonly missing: string[];
};
