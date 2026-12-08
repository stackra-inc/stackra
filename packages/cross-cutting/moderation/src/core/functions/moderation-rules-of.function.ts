/**
 * Stackra file contract:
 * Purpose: `moderationRulesOf`, the resolved `ModerationSettings` as the `ModerationRules` the service takes.
 * Boundary: a pure function.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import type { ModerationSettings } from "#core/moderation.settings";
import type { ModerationRules } from "#core/types/moderation-rules.type";

/**
 * The rules of `settings`.
 *
 * @example
 * const rules = moderationRulesOf(await this.settings.get(ModerationSettings));
 */
export function moderationRulesOf(
  settings: Pick<ModerationSettings, "autoHideThreshold" | "claimMinutes">,
): ModerationRules {
  return { autoHideThreshold: settings.autoHideThreshold, claimMinutes: settings.claimMinutes };
}
