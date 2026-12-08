/**
 * Stackra file contract:
 * Purpose: unit tests of `fileFindings` (STA-3695): only the lines written since the run started are filed; one fault
 *          seen in several variants is one issue; a quieted fault and a torn line are skipped; a missing findings file
 *          is a clean run that files nothing.
 * Boundary: test only; a fake tracker records the calls. Writes one file under the system temporary folder, removed
 *           afterwards.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3695.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import type { FaultTracker } from "#e2e/prod-watch/fault-tracker.type";
import { fileFindings } from "#e2e/prod-watch/file-findings.function";

/** A tracker with no open issues that records what it was asked to do. */
function recordingTracker(): { tracker: FaultTracker; calls: string[] } {
  const calls: string[] = [];
  let next = 0;
  return {
    calls,
    tracker: {
      findOpen: async () => undefined,
      create: async (group) => {
        next += 1;
        calls.push(`create ${group.first.kind} ${group.count}`);
        return `ISSUE-${next}`;
      },
      comment: async (id) => {
        calls.push(`comment ${id}`);
      },
    },
  };
}

/** One findings line: a 500 on `path`, seen at `at` in `project`. */
const line = (at: string, kind: string, path: string, project: string) =>
  JSON.stringify({ at, kind, path, detail: "500 GET https://api.tanel.app/v1/plans", project });

describe("fileFindings", () => {
  it("files the faults written since the run started, one issue per fault, skipping the quiet and the torn", async () => {
    const folder = mkdtempSync(join(tmpdir(), "prod-watch-findings-"));
    try {
      const file = join(folder, "findings.jsonl");
      writeFileSync(
        file,
        [
          line("2026-12-08T09:00:00.000Z", "response", "/en/pricing", "en-phone-dark"),
          line("2026-12-08T10:00:01.000Z", "response", "/en/pricing", "en-desktop-light"),
          line("2026-12-08T10:00:02.000Z", "response", "/ar/pricing", "ar-phone-dark"),
          line("2026-12-08T10:00:03.000Z", "overflow", "/en/", "en-phone-light"),
          '{"at":"2026-12-08T10:00:04.000Z","kind":"console"',
          line("2026-12-08T10:00:05.000Z", "not-a-rule", "/en/", "en-phone-light"),
          "",
        ].join("\n"),
      );
      const { tracker, calls } = recordingTracker();
      const result = await fileFindings({
        file,
        since: new Date("2026-12-08T10:00:00.000Z"),
        tracker,
        quiet: [{ match: "overflow | ", reason: "the hero carousel, tracked elsewhere" }],
      });
      expect(result).toEqual({ created: ["ISSUE-1"], commented: [] });
      expect(calls).toEqual(["create response 2"]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("files nothing when the run wrote no findings file", async () => {
    const { tracker, calls } = recordingTracker();
    const result = await fileFindings({
      file: join(tmpdir(), "prod-watch-no-such-folder", "findings.jsonl"),
      since: new Date(0),
      tracker,
    });
    expect(result).toEqual({ created: [], commented: [] });
    expect(calls).toEqual([]);
  });
});
