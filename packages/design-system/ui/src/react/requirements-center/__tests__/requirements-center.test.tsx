/**
 * Stackra file contract:
 * Purpose: proves the web RequirementsCenter switches between the stores' checklists, opens a requirement's steps
 *          drawer from its row and wires the host's callbacks to it, and draws its loading, empty and error states (the
 *          error with a retry).
 * Boundary: jsdom with real HeroUI and React Aria; the English catalogue answers (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";

import { RequirementsCenter } from "#react/requirements-center/requirements-center";
import { fakeRequirementChecklists } from "#testing/fakes/fake-requirement-checklists";

const CHECKLISTS = fakeRequirementChecklists();

describe("RequirementsCenter (web)", () => {
  it("shows the first store and switches to the other", () => {
    const onStoreChange = vi.fn();
    render(<RequirementsCenter checklists={CHECKLISTS} onStoreChange={onStoreChange} />);
    expect(screen.getByRole("radiogroup", { name: "Stores" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "App Store" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Google Play" }));
    expect(onStoreChange).toHaveBeenCalledWith("google_play");
    expect(screen.getByRole("heading", { level: 2, name: "Google Play" })).toBeTruthy();
    expect(screen.getByText("Play organisation verification")).toBeTruthy();
  });

  it("opens a requirement's drawer from its row and runs its action", async () => {
    const onRunCheck = vi.fn(() => Promise.resolve());
    render(<RequirementsCenter checklists={CHECKLISTS} onRunCheck={onRunCheck} />);
    fireEvent.click(screen.getByRole("button", { name: /^Support page/ }));
    expect(screen.getByRole("dialog", { name: "Support page" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Run check" }));
    });
    expect(onRunCheck).toHaveBeenCalledWith("support_url");
  });

  it("draws the loading state", () => {
    render(<RequirementsCenter checklists={[]} isLoading />);
    expect(screen.getByRole("region", { name: "Loading requirements" })).toBeTruthy();
  });

  it("draws the empty state when no store is listed", () => {
    render(<RequirementsCenter checklists={[]} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "No requirements for this store" }),
    ).toBeTruthy();
  });

  it("draws the error state with a retry", () => {
    const onRetry = vi.fn();
    render(<RequirementsCenter checklists={CHECKLISTS} isError onRetry={onRetry} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "The requirements could not load" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
