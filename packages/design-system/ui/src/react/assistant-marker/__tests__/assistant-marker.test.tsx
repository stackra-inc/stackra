/**
 * Stackra file contract:
 * Purpose: proves the web AssistantMarker says "Made with AI", or the review words for a field awaiting a check.
 * Boundary: jsdom with real HeroUI and React Aria; a stand-in slot answers the tasks, so no model runs.
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";

import { AssistantMarker } from "#react/assistant-marker/assistant-marker";

describe("AssistantMarker (web)", () => {
  it("names what the assistant made, and what awaits a check", () => {
    const { rerender } = render(<AssistantMarker />);
    expect(screen.getByText("Made with AI")).toBeTruthy();
    rerender(<AssistantMarker needsReview />);
    expect(screen.getByText("Filled by AI, check it")).toBeTruthy();
  });
});
