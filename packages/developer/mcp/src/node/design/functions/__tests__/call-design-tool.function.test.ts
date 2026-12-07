/**
 * Stackra file contract:
 * Purpose: unit tests of `callDesignTool` over `DESIGN_TOOLS`: the seven tools in order with closed JSON Schemas; a call
 *          answers its document as text and structured content; bad arguments and a missing source are failed
 *          documents, not protocol errors; any other throw is a -32603 protocol error; defaults are filled in.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";
import { z } from "zod";

import { DESIGN_TOOLS } from "#node/design/constants/design-tools.constant";
import { DesignSourceError } from "#node/design/errors/design-source.error";
import { callDesignTool } from "#node/design/functions/call-design-tool.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

/** The design tool named `name`. */
const tool = (name: string) => {
  const found = DESIGN_TOOLS.find((candidate) => candidate.name === name);
  if (found === undefined) throw new Error(`no tool ${name}`);
  return found;
};

describe("callDesignTool", () => {
  it("serves the seven design tools in the kit's order, each with a closed object schema", () => {
    expect(DESIGN_TOOLS.map((candidate) => candidate.name)).toEqual([
      "design_components",
      "design_component",
      "design_search",
      "design_icons",
      "design_tokens",
      "design_rules",
      "design_check",
    ]);
    for (const candidate of DESIGN_TOOLS) {
      expect(z.toJSONSchema(candidate.input, { io: "input" })).toMatchObject({
        type: "object",
        additionalProperties: false,
      });
      expect(candidate.description.length).toBeGreaterThan(20);
    }
    expect(z.toJSONSchema(tool("design_search").input, { io: "input" })).toMatchObject({
      required: ["query"],
      properties: { limit: { default: 10, minimum: 1, maximum: 50 } },
    });
  });

  it("answers the document as text and as structured content", () => {
    const result = callDesignTool(tool("design_component"), { name: "Button" }, fakeSources());

    expect(result.isError).toBe(false);
    expect(result.structuredContent).toMatchObject({ ok: true, name: "Button" });
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(result.structuredContent);
    // A default is filled in before the tool runs.
    const search = callDesignTool(tool("design_search"), { query: "button" }, fakeSources());
    expect(search.structuredContent["returned"]).toBeLessThanOrEqual(10);
  });

  it("answers bad arguments and a missing source as failed documents", () => {
    for (const args of [
      { query: "" },
      { query: "x", limit: 0 },
      { query: "x", extra: true },
      undefined,
    ]) {
      const result = callDesignTool(tool("design_search"), args, fakeSources());
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({
        ok: false,
        error: { code: "invalid-input" },
      });
    }
    const missing = {
      ...fakeSources(),
      icons: () => {
        throw new DesignSourceError("source-unavailable", "Set STACKRA_UI_DIR.");
      },
    };
    expect(callDesignTool(tool("design_icons"), {}, missing).structuredContent).toEqual({
      ok: false,
      error: { code: "source-unavailable", message: "Set STACKRA_UI_DIR." },
    });
  });

  it("answers any other failure as a -32603 protocol error", () => {
    const broken = {
      ...fakeSources(),
      rules: () => {
        throw new Error("disk on fire");
      },
    };
    expect(() => callDesignTool(tool("design_rules"), {}, broken)).toThrow(
      expect.objectContaining({ code: -32_603, message: "design_rules failed: disk on fire" }),
    );
  });
});
