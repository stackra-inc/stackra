/**
 * Stackra file contract:
 * Purpose: proves the SettingsPage's pure section helpers: `settingsSectionsOf` flattens groups in menu order,
 *          `settingsSectionHrefOf` gives `#<id>` (escaped) in hash routing and the section's href in route routing,
 *          `settingsSectionIdOfHash` reads a deep link back (and refuses empty, malformed, unknown and disabled ones),
 *          `resolveSettingsSectionId` picks the first real enabled candidate, and `filterSettingsGroups` keeps the
 *          matching sections (or a whole group whose label matches) and returns the groups unchanged for no query.
 * Boundary: pure functions; no rendering.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); STA-3855 (deep-linkable sections, settings search).
 */
import type { SettingsPageGroup } from "#contracts/types/settings-page-group.type";
import { filterSettingsGroups } from "#core/functions/filter-settings-groups.function";
import { resolveSettingsSectionId } from "#core/functions/resolve-settings-section-id.function";
import { settingsSectionHrefOf } from "#core/functions/settings-section-href-of.function";
import { settingsSectionIdOfHash } from "#core/functions/settings-section-id-of-hash.function";
import { settingsSectionsOf } from "#core/functions/settings-sections-of.function";

const GROUPS: readonly SettingsPageGroup[] = [
  {
    id: "project",
    label: "Project",
    sections: [
      { id: "general", label: "General", href: "/s/general" },
      { id: "custom domains", label: "Custom domains" },
      { id: "locked", label: "Locked", isDisabled: true },
    ],
  },
  {
    id: "danger",
    label: "Danger zone",
    tone: "danger",
    sections: [{ id: "delete", label: "Delete" }],
  },
];

describe("settings page section helpers", () => {
  it("flattens the groups in menu order", () => {
    expect(settingsSectionsOf(GROUPS).map((section) => section.id)).toEqual([
      "general",
      "custom domains",
      "locked",
      "delete",
    ]);
  });

  it("links a section by escaped fragment in hash routing and by href in route routing", () => {
    const general = { id: "general", label: "General", href: "/s/general" };
    const domains = { id: "custom domains", label: "Custom domains" };
    expect(settingsSectionHrefOf(domains, "hash")).toBe("#custom%20domains");
    expect(settingsSectionHrefOf(general, "route")).toBe("/s/general");
    expect(settingsSectionHrefOf(domains, "route")).toBeUndefined();
  });

  it("reads a deep link back, with or without its #", () => {
    expect(settingsSectionIdOfHash("#custom%20domains", GROUPS)).toBe("custom domains");
    expect(settingsSectionIdOfHash("delete", GROUPS)).toBe("delete");
  });

  it("refuses an empty, malformed, unknown or disabled fragment", () => {
    for (const hash of ["", "#", "#%E0%A4%A", "#nowhere", "#locked"])
      expect(settingsSectionIdOfHash(hash, GROUPS)).toBeUndefined();
  });

  it("resolves the first real, enabled candidate, else the first enabled section", () => {
    expect(resolveSettingsSectionId(GROUPS, [undefined, "locked", "delete"])).toBe("delete");
    expect(resolveSettingsSectionId(GROUPS, ["gone"])).toBe("general");
    expect(resolveSettingsSectionId([], ["general"])).toBeUndefined();
  });

  it("filters to the matching sections, or a whole group whose label matches", () => {
    expect(filterSettingsGroups(GROUPS, "  ")).toBe(GROUPS);
    expect(filterSettingsGroups(GROUPS, "DOMAIN")).toEqual([
      { ...GROUPS[0], sections: [{ id: "custom domains", label: "Custom domains" }] },
    ]);
    expect(filterSettingsGroups(GROUPS, "danger")).toEqual([GROUPS[1]]);
    expect(filterSettingsGroups(GROUPS, "zzz")).toEqual([]);
  });
});
