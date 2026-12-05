/**
 * Stackra file contract:
 * Purpose: proves the web `DiffReview` counts what is left, accepts all, and applies only once every change has an
 *          answer.
 *          Its keep-all and arrow icons draw from its own registry (STA-3219).
 *          The app's own icons win over the review's drawings (review L-R4).
 * Boundary: jsdom with real HeroUI and English words.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0022 (test placement); STA-1371.
 */
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";

import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";

import { DiffReview } from "#react/diff-review/diff-review";

const CHANGES = [
  { id: "price", label: "Price", before: "10", after: "12" },
  { id: "zone", label: "Zone", before: null, after: "Gulf" },
];

/** An app's own drawing, to prove it wins. */
const AppArrow = () => <svg data-testid="app-arrow" />;

describe("DiffReview (web)", () => {
  it("accepts all the pending changes", () => {
    const onDecisionsChange = vi.fn();
    render(
      <DiffReview
        label="Feed"
        changes={CHANGES}
        decisions={{ zone: "rejected" }}
        onDecisionsChange={onDecisionsChange}
      />,
    );
    expect(screen.getByRole("status").textContent).toBe("1 left to review");
    expect(screen.getByText("Not set")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(onDecisionsChange).toHaveBeenCalledWith({ price: "accepted", zone: "rejected" });
  });

  it("applies once every change is answered", () => {
    const onApply = vi.fn();
    const decisions = { price: "accepted", zone: "rejected" } as const;
    render(
      <DiffReview
        label="Feed"
        changes={CHANGES}
        decisions={decisions}
        onDecisionsChange={() => undefined}
        onApply={onApply}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply changes" }));
    expect(onApply).toHaveBeenCalledWith(decisions);
  });

  it("draws its keep-all and arrow icons with no registry of the app's (STA-3219)", () => {
    const { container } = render(
      <DiffReview label="Changes" changes={CHANGES} decisions={{}} onDecisionsChange={vi.fn()} />,
    );
    expect(container.querySelector("svg.lucide-check-check")).toBeTruthy();
    expect(container.querySelector("svg.lucide-arrow-right")).toBeTruthy();
  });

  it("draws the app's own arrow when its registry holds one, and its own keep-all otherwise", () => {
    const { container } = render(
      <IconRegistryProvider registry={defineIconRegistry({ "arrow-right": AppArrow })}>
        <DiffReview label="Changes" changes={CHANGES} decisions={{}} onDecisionsChange={vi.fn()} />
      </IconRegistryProvider>,
    );
    expect(screen.getAllByTestId("app-arrow").length).toBeGreaterThan(0);
    expect(container.querySelector("svg.lucide-arrow-right")).toBeNull();
    expect(container.querySelector("svg.lucide-check-check")).toBeTruthy();
  });
});
