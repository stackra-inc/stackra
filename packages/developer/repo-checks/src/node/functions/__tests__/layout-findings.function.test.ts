/**
 * Stackra file contract:
 * Purpose: unit tests of `layoutFindings`: the template comes from `.agents/agents.yaml`'s `template` (STA-2941) and,
 *          in a repository still on Figentra Flow, from flow.config.json's preset; neither is neutral.
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0528 (decision 2); STA-2941; ADR 0022 (test placement).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { layoutFindings } from "#node/functions/layout-findings.function";

// @covers sta-2941:AC-006

/** A repository root holding `files` (path → text). */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "layout-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

/** The required entries plus `assets/`, which only the stackra template holds. */
const FILES = [".agents/agents.yaml", "AGENTS.md", "README.md", "docs/index.md", "assets/logo.svg"];

describe("layoutFindings", () => {
  it("reads the template from .agents/agents.yaml", () => {
    const root = repository({ ".agents/agents.yaml": "template: stackra\n" });
    expect(layoutFindings({ root, files: FILES })).toEqual([]);
  });

  it("falls back to flow.config.json's preset in a repository still on Figentra Flow", () => {
    const root = repository({ "flow.config.json": '{ "preset": "stackra" }' });
    expect(layoutFindings({ root, files: [...FILES, "flow.config.json"] })).toEqual([]);
  });

  it("holds a repository with neither to the neutral template", () => {
    const root = repository({});
    expect(layoutFindings({ root, files: FILES }).map((f) => f.text)).toEqual([
      "assets: not in the neutral template; remove it or declare it in package.json stackra.layout.allow with the reason (ADR 0526 d4)",
    ]);
  });
});
