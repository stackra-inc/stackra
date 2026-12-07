/**
 * Stackra file contract:
 * Purpose: unit tests of `writeSpecRetired`: outside GitHub Actions it prints only the retirement notice on stderr,
 *          naming the command and saying the exit 0 is deliberate; with `GITHUB_ACTIONS=true` it also prints the notice
 *          as a `::warning::` annotation on stdout (F-13 of the 0.34.0 CLI test matrix).
 * Boundary: test only; the streams are in-memory strings and the environment is passed in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the owner's ruling of 2026-12-04 (loop 1 amendment, item A4);
 *                     STA-3462.
 */
import { describe, expect, it } from "@stackra/testing";

import { writeSpecRetired } from "#node/functions/write-spec-retired.function";

/** Two in-memory streams and what each received. */
const streams = () => {
  const written = { stdout: "", stderr: "" };
  const io = {
    stdout: { write: (text: string) => void (written.stdout += text) },
    stderr: { write: (text: string) => void (written.stderr += text) },
  };
  return { io, written };
};

describe("writeSpecRetired", () => {
  it("prints the notice on stderr only, outside GitHub Actions", () => {
    const { io, written } = streams();
    writeSpecRetired(io, "spec gate", {});
    expect(written.stdout).toBe("");
    expect(written.stderr).toMatch(/^`stackra spec gate` is retired: .*It exits 0 on purpose/);
    expect(written.stderr.endsWith("\n")).toBe(true);
  });

  it("adds a warning annotation on stdout inside GitHub Actions", () => {
    const { io, written } = streams();
    writeSpecRetired(io, "spec trace", { GITHUB_ACTIONS: "true" });
    expect(written.stderr).toContain("`stackra spec trace` is retired");
    expect(written.stdout).toMatch(
      /^::warning title=stackra spec trace is retired::`stackra spec trace` is retired: /,
    );
  });
});
