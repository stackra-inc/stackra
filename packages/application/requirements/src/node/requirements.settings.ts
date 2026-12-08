/**
 * Stackra file contract:
 * Purpose: `RequirementsSettings`, the Requirements Center's dashboard-editable defaults: which market overlay applies,
 *          which requirements are switched off or optional, the platform's own store team ids, and the reminder and
 *          stuck windows. Resolved through the settings cascade (platform, product, then the member's scope).
 * Boundary: the module's one settings group, key `requirements`. Everything that decides what the publishing gate
 *           waits on (market, disabled, optional, platform team ids and legal names) is held at the platform and product levels only,
 *           so a member can never switch a requirement off for itself; the reminder and staff-queue windows are held there too, so a
 *           member cannot keep itself off the staff queue. Never a
 *           secret. It registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 13 and 16); ADR 0307; ADR 0323 (decision 4); ADR 0545 (decision 6: the
 *                     platform team id is data); STA-3735 ("dashboard-editable defaults").
 */
import { Setting, SettingScope, Settings } from "@stackra/settings";
import { TenancyScopes } from "@stackra/tenancy";
import { Int, registerSchemas } from "@stackra/validation";
import { z } from "zod";

/**
 * The defaults below ship with the package; the dashboard changes them without a release.
 *
 * @example
 * const { market, disabled, optional } = await this.settings.get(RequirementsSettings);
 */
export class RequirementsSettings extends Settings({
  scopes: [SettingScope.Platform, SettingScope.Product, TenancyScopes.Tenant],
}) {
  /** The market overlay applied over the base catalogue; empty for none. */
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    lockable: true,
  })
  market = "";

  /** Requirement ids switched off for every member (removed from checklists and dependencies). */
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    approval: true,
  })
  disabled: string[] = [];

  /** Requirement ids kept on the checklist that the publishing gate no longer waits on. */
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    approval: true,
  })
  optional: string[] = [];

  /** The platform's own Apple team ids (and Google developer account ids); a member's connection must reach another. */
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    approval: true,
  })
  platformTeamIds: string[] = [];

  /** The platform's own legal names; a member's seller check fails when its legal name or listing seller is one. */
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    approval: true,
  })
  platformLegalNames: string[] = [];

  /** Days without activity after which a member working on a requirement gets a Notify reminder. */
  @Int({
    min: 1,
    max: 60,
  })
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    lockable: true,
  })
  remindAfterDays = 3;

  /** Days without activity (or past the typical wait) after which a requirement joins the staff queue. */
  @Int({
    min: 1,
    max: 90,
  })
  @Setting({
    scopes: [SettingScope.Platform, SettingScope.Product],
    lockable: true,
  })
  stuckAfterDays = 7;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementsSettings,
    z.object({
      market: z.string().max(40).default(""),
      disabled: z.array(z.string().max(64)).default([]),
      optional: z.array(z.string().max(64)).default([]),
      platformTeamIds: z.array(z.string().max(64)).default([]),
      platformLegalNames: z.array(z.string().max(200)).default([]),
      remindAfterDays: z.number().int().min(1).max(60).default(3),
      stuckAfterDays: z.number().int().min(1).max(90).default(7),
    }),
  ],
]);
