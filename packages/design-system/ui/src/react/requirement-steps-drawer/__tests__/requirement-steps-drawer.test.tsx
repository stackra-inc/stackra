/**
 * Stackra file contract:
 * Purpose: proves the web RequirementStepsDrawer opens on a requirement named by its title, draws its numbered steps
 *          with external links, documents, usual wait and last check, offers only the actions its state allows (one of
 *          them `core`), calls each with the requirement's id, shows the catalogue's failure line when one rejects,
 *          names what blocks a requirement, and closes through its close button.
 * Boundary: jsdom with real HeroUI and React Aria; the English catalogue answers (no I18nProvider mounted).
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0520; ADR 0022 (test placement); STA-3735.
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import type { RequirementItem } from "#contracts/types/requirement-item.type";
import { RequirementStepsDrawer } from "#react/requirement-steps-drawer/requirement-steps-drawer";
import { fakeRequirementChecklists } from "#testing/fakes/fake-requirement-checklists";

const [APP_STORE] = fakeRequirementChecklists();
const ITEMS = APP_STORE?.items ?? [];
const byId = (id: string): RequirementItem =>
  ITEMS.find((each) => each.id === id) as RequirementItem;

describe("RequirementStepsDrawer (web)", () => {
  it("draws the guide of an attested requirement in progress", () => {
    render(
      <RequirementStepsDrawer
        item={byId("duns_number")}
        items={ITEMS}
        onClose={() => undefined}
        onAttest={() => Promise.resolve()}
        onMarkWaiting={() => Promise.resolve()}
        onContactSupport={() => Promise.resolve("conv_1")}
      />,
    );
    const dialog = screen.getByRole("dialog", { name: "D-U-N-S number" });
    const view = within(dialog);
    expect(view.getByText("Step 1")).toBeTruthy();
    expect(view.getByText("Look up your number")).toBeTruthy();
    const link = view.getByRole("link", { name: /Open the lookup/ });
    expect(link.getAttribute("href")).toBe("https://example.com/lookup");
    expect(view.getByText("Certificate of incorporation")).toBeTruthy();
    expect(view.getByText("Usually takes 5 to 30 days")).toBeTruthy();
    expect(view.getByRole("textbox", { name: /Your D-U-N-S number/ })).toBeTruthy();
    expect(view.getByRole("button", { name: "Contact support" })).toBeTruthy();
    expect(view.queryByRole("button", { name: "Start" })).toBeNull();
    expect(view.queryByRole("button", { name: "Mark as done" })).toBeNull();
  });

  it("marks waiting with the requirement's id", async () => {
    const onMarkWaiting = vi.fn(() => Promise.resolve());
    render(
      <RequirementStepsDrawer
        item={byId("duns_number")}
        onClose={() => undefined}
        onMarkWaiting={onMarkWaiting}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "I am waiting on the store" }));
    });
    expect(onMarkWaiting).toHaveBeenCalledWith("duns_number");
  });

  it("shows a failed check and the failure line when the check rejects", async () => {
    const onRunCheck = vi.fn(() => Promise.reject(new Error("server text")));
    render(
      <RequirementStepsDrawer
        item={byId("support_url")}
        onClose={() => undefined}
        onRunCheck={onRunCheck}
      />,
    );
    expect(screen.getByText("Did not pass")).toBeTruthy();
    expect(screen.getByText(/The page did not answer\./)).toBeTruthy();
    const check = screen.getByRole("button", { name: "Run check" });
    expect(check.classList.contains("button--core")).toBe(true);
    await act(async () => {
      fireEvent.click(check);
    });
    expect(onRunCheck).toHaveBeenCalledWith("support_url");
    // The failed check's Alert is an alert too, so the failure line is found by its words.
    await waitFor(() =>
      expect(screen.getByText("The check could not run. Try again.").getAttribute("role")).toBe(
        "alert",
      ),
    );
  });

  it("offers Start on an unblocked requirement and refuses it on a blocked one", async () => {
    const onStart = vi.fn(() => Promise.resolve());
    const open: RequirementItem = { ...byId("apple_enrolment"), blockedBy: [] };
    const { rerender } = render(
      <RequirementStepsDrawer
        item={open}
        items={ITEMS}
        onClose={() => undefined}
        onStart={onStart}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start" }));
    });
    expect(onStart).toHaveBeenCalledWith("apple_enrolment");
    rerender(
      <RequirementStepsDrawer
        item={byId("apple_enrolment")}
        items={ITEMS}
        onClose={() => undefined}
        onStart={onStart}
      />,
    );
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(screen.getByText("Needs first: D-U-N-S number")).toBeTruthy();
  });

  it("shows a recorded answer on a requirement that is done, and closes", () => {
    const onClose = vi.fn();
    render(
      <RequirementStepsDrawer
        item={byId("privacy_url")}
        onClose={onClose}
        onAttest={() => Promise.resolve()}
      />,
    );
    expect(screen.getByText("Recorded answer: https://example.com/privacy")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Close/ }));
    expect(onClose).toHaveBeenCalled();
  });

  it("is closed without a requirement", () => {
    render(<RequirementStepsDrawer item={null} onClose={() => undefined} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
