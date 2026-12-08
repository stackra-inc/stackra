/**
 * Stackra file contract:
 * Purpose: part of the consumer contract of the `./react` entry: the components of the UI build list's wave 2 fields
 *          and maps (`Autocomplete`, `ColorField`, `ColorSwatch`, `Flag`, `MarkerMap`), the Requirements Center
 *          parts (STA-3735) and the record pager and success state parts (STA-3747) are exported, each the same
 *          function as its own module.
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
import { useListOrder } from "#react/hooks/use-list-order";
import { useListOrderPublisher } from "#react/hooks/use-list-order-publisher";
import { usePublishListOrder } from "#react/hooks/use-publish-list-order";
import { useRecordPager } from "#react/hooks/use-record-pager";
import * as react from "#react/index";
import { MarkerMap } from "#react/marker-map/marker-map";
import { RecordPager } from "#react/record-pager/record-pager";
import { RecordSaveActions } from "#react/record-pager/record-save-actions";
import { RequirementAttestForm } from "#react/requirement-attest-form/requirement-attest-form";
import { RequirementStatusChip } from "#react/requirement-status-chip/requirement-status-chip";
import { RequirementStepsDrawer } from "#react/requirement-steps-drawer/requirement-steps-drawer";
import { RequirementsCenter } from "#react/requirements-center/requirements-center";
import { RequirementsChecklist } from "#react/requirements-checklist/requirements-checklist";
import { SuccessState } from "#react/success-state/success-state";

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

  it("exports the record pager, its list order hooks and the success state", () => {
    expect(react.RecordPager).toBe(RecordPager);
    expect(react.RecordSaveActions).toBe(RecordSaveActions);
    expect(react.SuccessState).toBe(SuccessState);
    expect(react.useListOrder).toBe(useListOrder);
    expect(react.useListOrderPublisher).toBe(useListOrderPublisher);
    expect(react.usePublishListOrder).toBe(usePublishListOrder);
    expect(react.useRecordPager).toBe(useRecordPager);
  });
});
