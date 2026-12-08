/**
 * Stackra file contract:
 * Purpose: unit tests of `designComponent`: a loosely spelled name answers with import lines, parts and props (with
 *          their descriptions and keywords); a web-only component has no native import; an unregistered part answers
 *          marked with nothing invented; an unknown name fails with the nearest names.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designComponent } from "#node/design/functions/design-component.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

describe("designComponent", () => {
  it("answers a loosely spelled name with import lines, parts and props", () => {
    const doc = designComponent({ name: "button group" }, fakeSources());

    expect(doc).toMatchObject({
      ok: true,
      name: "ButtonGroup",
      import: {
        web: 'import { ButtonGroup } from "@stackra/ui/react";',
        native: 'import { ButtonGroup } from "@stackra/ui/native";',
      },
      parts: ["ButtonGroup"],
    });
    expect(doc["props"]).toEqual([
      {
        part: "ButtonGroup",
        name: "label",
        type: "string",
        required: true,
        default: null,
        kind: "prop",
      },
    ]);
    const button = designComponent({ name: "Button" }, fakeSources());
    expect(button["props"]).toContainEqual(
      expect.objectContaining({
        name: "isLoading",
        description: "Shows a spinner while the action runs.",
      }),
    );
    expect(designComponent({ name: "skeleton" }, fakeSources())["keywords"]).toEqual([
      "loading",
      "placeholder",
      "shimmer",
    ]);
    expect(designComponent({ name: "date-picker" }, fakeSources())["import"]).toEqual({
      web: 'import { DatePicker } from "@stackra/ui/react";',
      native: null,
    });
  });

  it("answers an unregistered part marked, with nothing invented", () => {
    expect(designComponent({ name: "approval card" }, fakeSources())).toMatchObject({
      ok: true,
      name: "ApprovalCard",
      registered: false,
      mark: "not in the registry",
      purpose: null,
      import: { web: 'import { ApprovalCard } from "@stackra/ui/react";', native: null },
    });
  });

  it("fails on an unknown name with the nearest names", () => {
    const doc = designComponent({ name: "Buton" }, fakeSources());

    expect(doc).toMatchObject({ ok: false, error: { code: "not-found" } });
    expect((doc["nearest"] as string[])[0]).toBe("Button");
    expect(JSON.stringify(doc)).toContain("Nearest names: Button");
  });
});
