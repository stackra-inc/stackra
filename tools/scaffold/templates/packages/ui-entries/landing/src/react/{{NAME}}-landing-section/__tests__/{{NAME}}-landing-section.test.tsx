/**
 * Stackra file contract:
 * Purpose: proves the example landing section draws its title as a section heading under the `#{{NAME}}` anchor and
 *          its line in the design system's language, Arabic included.
 * Boundary: jsdom with the real `@stackra/ui` provider; checks elements and text, not computed styles.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0080; ADR 0022 (test placement).
 */
import { DesignSystemProvider } from "@stackra/ui/react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import { {{PASCAL}}LandingSection } from "../{{NAME}}-landing-section";

describe("{{PASCAL}}LandingSection", () => {
  it("draws the title under its anchor and the Arabic line on an Arabic page", () => {
    const { container } = render(
      <DesignSystemProvider defaultLocale="ar">
        <{{PASCAL}}LandingSection />
      </DesignSystemProvider>,
    );
    expect(container.querySelector("#{{NAME}}")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("{{TITLE}}");
    expect(screen.getByText({{CONSTANT}}_MESSAGES["ar"]?.landingBody ?? "")).toBeTruthy();
  });
});
