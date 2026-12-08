/**
 * Stackra file contract:
 * Purpose: `ModerationSettings`, the moderation settings an admin edits on the dashboard without a deploy: how many
 *          open reports hide an item until staff decide, and how long a staff member's claim on a case lasts.
 * Boundary: this package's one settings group; its key is `moderation` and its settings
 *           `moderation.autoHideThreshold` and `moderation.claimMinutes`. 0 turns auto-hide off. Resolved through the
 *           settings cascade (the platform's default, then a scope node below). Never a secret. `moderationRulesOf`
 *           turns the resolved group into the `ModerationRules` the service takes. It registers its schema when the
 *           module loads (STA-339 replaces the registration).
 * Runtime: isomorphic
 * Governing contract: STA-3547; ADR 0307 (rules 22 to 24); ADR 0294 (decisions 16 and 20); ADR 0323.
 */
import { SettingScope, Settings } from "@stackra/settings";
import { Int, registerSchemas } from "@stackra/validation";
import { z } from "zod";

/**
 * The moderation settings.
 *
 * @example
 * const rules = moderationRulesOf(await this.settings.get(ModerationSettings));
 */
export class ModerationSettings extends Settings({
  scopes: [SettingScope.Platform, SettingScope.Node],
}) {
  /** Open reports that hide an item until staff decide; 0 never hides automatically. */
  @Int({
    min: 0,
    max: 1000,
  })
  autoHideThreshold = 5;

  /** Minutes a staff member's claim on a case lasts before another may take it. */
  @Int({
    min: 1,
    max: 1440,
  })
  claimMinutes = 30;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ModerationSettings,
    z.object({
      autoHideThreshold: z.number().int().min(0).max(1000).default(5),
      claimMinutes: z.number().int().min(1).max(1440).default(30),
    }),
  ],
]);
