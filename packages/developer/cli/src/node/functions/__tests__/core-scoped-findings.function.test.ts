/**
 * Stackra file contract:
 * Purpose: unit tests of `coreScopedFindings`: in the core repository it runs the duplicate exports against core's
 *          lists, the architecture map and the test markers, and skips nothing; in an app it runs the duplicate
 *          exports as `app`, never the architecture map, and the test markers only once the app keeps its own review
 *          list, with one note per skipped rule (STA-3462, R4: a fresh app failed with 88 to 91 core findings); without
 *          the list a committed `.only` is still judged, since that finding needs no list.
 * Boundary: test only; the three checks and the marker scan are replaced, and the workspace is a temporary folder
 *           holding at most the review list.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (decision 4); STA-3462.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { architectureMapFindings } from "#node/architecture-map/functions/architecture-map-findings.function";
import { duplicateExportFindings } from "#node/duplicate-exports/functions/duplicate-export-findings.function";
import { coreScopedFindings } from "#node/functions/core-scoped-findings.function";
import { TEST_MARKERS_LIST_FILE } from "#node/test-markers/constants/test-markers-list-file.constant";
import { testMarkerFindings } from "#node/test-markers/functions/test-marker-findings.function";
import { testMarkers } from "#node/test-markers/functions/test-markers.function";
import type { TestMarker } from "#node/test-markers/types/test-marker.type";

vi.mock("#node/architecture-map/functions/architecture-map-findings.function", () => ({
  architectureMapFindings: vi.fn(),
}));
vi.mock("#node/duplicate-exports/functions/duplicate-export-findings.function", () => ({
  duplicateExportFindings: vi.fn(),
}));
vi.mock("#node/test-markers/functions/test-marker-findings.function", () => ({
  testMarkerFindings: vi.fn(),
}));
vi.mock("#node/test-markers/functions/test-markers.function", () => ({ testMarkers: vi.fn() }));

/** One finding per stand-in check, so each check's presence shows in the result. */
const DUPLICATE = { dir: "packages/data/a", text: "exported name x is declared twice" };
const MAP = { dir: "apps/docs", text: "the architecture map is out of date" };
const MARKER = { dir: "services/a", text: "skipIf is not in the review list" };

/** The scanned markers: an environment gate the list would review, and a committed `.only` that needs no list. */
const GATE: TestMarker = {
  file: "services/a/src/__tests__/a.test.ts",
  line: 3,
  kind: "skipIf",
  title: "gated",
};
const ONLY: TestMarker = {
  file: "services/a/src/__tests__/a.test.ts",
  line: 9,
  kind: "only",
  title: "alone",
};

/** A fixed day, so a quarantine date never decides a case. */
const TODAY = new Date("2026-12-07T00:00:00Z");

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-core-scoped-"));
  vi.mocked(duplicateExportFindings).mockReset().mockReturnValue([DUPLICATE]);
  vi.mocked(architectureMapFindings).mockReset().mockReturnValue([MAP]);
  vi.mocked(testMarkerFindings).mockReset().mockReturnValue([MARKER]);
  vi.mocked(testMarkers).mockReset().mockReturnValue([GATE, ONLY]);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("coreScopedFindings", () => {
  it("runs all three rules in the core repository and skips nothing", () => {
    const result = coreScopedFindings(root, "core", [], TODAY);
    expect(result).toEqual({ findings: [DUPLICATE, MAP, MARKER], skipped: [] });
    expect(vi.mocked(duplicateExportFindings).mock.calls[0]?.[3]).toBe("core");
  });

  it("in an app checks its own exports and .only, and notes the map and list review", () => {
    const result = coreScopedFindings(root, "app", [], TODAY);
    // The stand-in marker check answers for the `.only` markers it is handed; the gate is never handed to it.
    expect(result.findings).toEqual([DUPLICATE, MARKER]);
    expect(vi.mocked(duplicateExportFindings).mock.calls[0]?.[3]).toBe("app");
    expect(architectureMapFindings).not.toHaveBeenCalled();
    expect(vi.mocked(testMarkerFindings).mock.calls).toEqual([[root, TODAY, [ONLY]]]);
    expect(result.skipped).toEqual([
      expect.stringContaining("skipped the architecture map"),
      expect.stringContaining(`no ${TEST_MARKERS_LIST_FILE}`),
    ]);
  });

  it("checks an app's test markers once it keeps its own review list", () => {
    mkdirSync(dirname(join(root, TEST_MARKERS_LIST_FILE)), { recursive: true });
    writeFileSync(join(root, TEST_MARKERS_LIST_FILE), "gates: {}\nquarantine: {}\n");
    const result = coreScopedFindings(root, "app", [], TODAY);
    expect(result.findings).toEqual([DUPLICATE, MARKER]);
    // With the list, every marker is judged, as in core.
    expect(vi.mocked(testMarkerFindings).mock.calls).toEqual([[root, TODAY, [GATE, ONLY]]]);
    expect(result.skipped).toEqual([expect.stringContaining("skipped the architecture map")]);
  });
});
