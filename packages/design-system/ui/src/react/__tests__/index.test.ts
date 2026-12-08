/**
 * Stackra file contract:
 * Purpose: part of the consumer contract of the `./react` entry: the components of the UI build list's wave 2 fields
 *          and maps (`Autocomplete`, `ColorField`, `ColorSwatch`, `Flag`, `MarkerMap`) and the Requirements Center
 *          parts (STA-3735) are exported, each the same function as its own module.
 * Boundary: test only; imports the barrel through its `#react` alias. The entry's other exports are proved by their
 *           own tests.
 * Runtime: browser (vitest, jsdom: some modules the barrel loads read the window)
 * Governing contract: ADR 0022; ADR 0294 (decision 15); STA-1981.
 */
// @vitest-environment jsdom
import { Autocomplete } from "#react/autocomplete/autocomplete";
import { ColorField } from "#react/color-field/color-field";
import { ColorSwatch } from "#react/color-swatch/color-swatch";
import { ContactSupportButton } from "#react/contact-support-button/contact-support-button";
import { Flag } from "#react/flag/flag";
import * as react from "#react/index";
import { MarkerMap } from "#react/marker-map/marker-map";
import { RequirementAttestForm } from "#react/requirement-attest-form/requirement-attest-form";
import { RequirementStatusChip } from "#react/requirement-status-chip/requirement-status-chip";
import { RequirementStepsDrawer } from "#react/requirement-steps-drawer/requirement-steps-drawer";
import { RequirementsCenter } from "#react/requirements-center/requirements-center";
import { RequirementsChecklist } from "#react/requirements-checklist/requirements-checklist";

describe("@stackra/ui/react", () => {
  it("exports the wave 2 fields and maps", () => {
    expect(react.Autocomplete).toBe(Autocomplete);
    expect(react.ColorField).toBe(ColorField);
    expect(react.ColorSwatch).toBe(ColorSwatch);
    expect(react.Flag).toBe(Flag);
    expect(react.MarkerMap).toBe(MarkerMap);
  });

  it("exports the Requirements Center parts", () => {
    expect(react.RequirementStatusChip).toBe(RequirementStatusChip);
    expect(react.RequirementsChecklist).toBe(RequirementsChecklist);
    expect(react.RequirementStepsDrawer).toBe(RequirementStepsDrawer);
    expect(react.RequirementAttestForm).toBe(RequirementAttestForm);
    expect(react.ContactSupportButton).toBe(ContactSupportButton);
    expect(react.RequirementsCenter).toBe(RequirementsCenter);
  });
});
