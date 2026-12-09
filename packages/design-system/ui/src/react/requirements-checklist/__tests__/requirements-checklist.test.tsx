/**
 * Stackra file contract:
 * Purpose: proves the web RequirementsChecklist names its region and heading by the store, says how many required items
 *          are left or that the store is ready, draws each requirement with its status, "Required" chip, next step,
 *          blocking note and usual wait, reports a row press by id, and draws its loading and empty states.
 * Boundary: jsdom with real HeroUI and the English catalogue (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";

import type { RequirementsStoreChecklist } from "#contracts/types/requirements-store-checklist.type";
import { RequirementsChecklist } from "#react/requirements-checklist/requirements-checklist";
import { fakeRequirementChecklists } from "#testing/fakes/fake-requirement-checklists";

/** The fictional checklists, the App Store's first. */
const [APP_STORE, GOOGLE_PLAY] = fakeRequirementChecklists() as readonly [
  RequirementsStoreChecklist,
  RequirementsStoreChecklist,
];

describe("RequirementsChecklist (web)", () => {
  it("names the store and counts the required items left", () => {
    render(<RequirementsChecklist checklist={APP_STORE} />);
    expect(screen.getByRole("region", { name: "App Store requirements" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "App Store" })).toBeTruthy();
    expect(screen.getByText("3 required items left")).toBeTruthy();
  });

  it("says a store is ready to publish", () => {
    render(<RequirementsChecklist checklist={GOOGLE_PLAY} headingLevel={3} />);
    expect(screen.getByRole("heading", { level: 3, name: "Google Play" })).toBeTruthy();
    expect(screen.getByText("Ready to publish")).toBeTruthy();
  });

  it("draws each row's status, required chip, next step, blocking note and wait", () => {
    render(<RequirementsChecklist checklist={APP_STORE} />);
    const enrolment = screen.getByText("Apple Developer enrolment").closest("li");
    expect(enrolment).not.toBeNull();
    const row = within(enrolment as HTMLElement);
    expect(row.getByRole("img", { name: "Status: Not started" })).toBeTruthy();
    expect(row.getByText("Required")).toBeTruthy();
    expect(row.getByText("Next: Enrol your organisation")).toBeTruthy();
    expect(row.getByText("Needs first: D-U-N-S number")).toBeTruthy();
    expect(row.getByText("Usually takes 2 days")).toBeTruthy();
    const duns = within(
      screen.getByText("D-U-N-S number", { selector: "span" }).closest("li") as HTMLElement,
    );
    expect(duns.getByText("Usually takes 5 to 30 days")).toBeTruthy();
    // The privacy policy is optional: no "Required" chip.
    const privacy = within(screen.getByText("Privacy policy").closest("li") as HTMLElement);
    expect(privacy.queryByText("Required")).toBeNull();
    expect(privacy.getByRole("img", { name: "Status: Done" })).toBeTruthy();
  });

  it("reports a row press with the requirement's id", () => {
    const onSelect = vi.fn();
    render(<RequirementsChecklist checklist={APP_STORE} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: /^Support page/ }));
    expect(onSelect).toHaveBeenCalledWith("support_url");
  });

  it("shows placeholder rows while it loads and is busy", () => {
    render(<RequirementsChecklist isLoading />);
    const region = screen.getByRole("region", { name: "Loading requirements" });
    expect(region.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("shows the empty state for a store with no requirements", () => {
    render(<RequirementsChecklist checklist={{ ...GOOGLE_PLAY, items: [] }} />);
    expect(
      screen.getByRole("heading", { level: 3, name: "No requirements for this store" }),
    ).toBeTruthy();
  });
});
