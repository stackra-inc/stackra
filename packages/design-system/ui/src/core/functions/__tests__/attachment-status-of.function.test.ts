/**
 * Stackra file contract:
 * Purpose: proves `attachmentStatusOf`: a failed upload wins over everything, an upload under way over the virus
 *          check, the check's state over a finished file, and a file with nothing to say is `done`.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3799.
 */
import { attachmentStatusOf } from "#core/functions/attachment-status-of.function";

describe("attachmentStatusOf", () => {
  it("puts a failed upload first, then an upload under way, then the virus check", () => {
    expect(attachmentStatusOf({ error: "", progress: 40, scan: "blocked" })).toBe("error");
    expect(attachmentStatusOf({ progress: 40, scan: "scanning" })).toBe("uploading");
    expect(attachmentStatusOf({ scan: "blocked" })).toBe("blocked");
    expect(attachmentStatusOf({ scan: "scanning" })).toBe("scanning");
  });

  it("reads a file with nothing to say as done", () => {
    expect(attachmentStatusOf({})).toBe("done");
    expect(attachmentStatusOf({ error: undefined, progress: undefined, scan: undefined })).toBe(
      "done",
    );
  });
});
