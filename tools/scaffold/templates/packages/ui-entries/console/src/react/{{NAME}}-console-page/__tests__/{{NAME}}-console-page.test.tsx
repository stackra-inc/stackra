/**
 * Stackra file contract:
 * Purpose: proves the example console page draws its title as the page heading and its line in the design system's
 *          language, Arabic included.
 * Boundary: jsdom with the real `@stackra/ui` provider; checks elements and text, not computed styles.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0080; ADR 0022 (test placement).
 */
import { DesignSystemProvider } from "@stackra/ui/react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import { {{PASCAL}}ConsolePage } from "../{{NAME}}-console-page";

describe("{{PASCAL}}ConsolePage", () => {
  it("draws the title and the Arabic line on an Arabic page", () => {
    render(
      <DesignSystemProvider defaultLocale="ar">
        <{{PASCAL}}ConsolePage />
      </DesignSystemProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("{{TITLE}}");
    expect(screen.getByText({{CONSTANT}}_MESSAGES["ar"]?.consoleBody ?? "")).toBeTruthy();
  });
});
