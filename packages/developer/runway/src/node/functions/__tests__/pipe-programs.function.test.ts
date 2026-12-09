/**
 * Stackra file contract:
 * Purpose: unit tests of `pipePrograms` (STA-3273): the first program's standard output reaches the second's standard
 *          input with no shell between them, and it resolves when both exit 0; a program that fails is named with what
 *          it printed on standard error; a program that cannot start is named too.
 * Boundary: test only; runs `/bin/sh` with test scripts and writes only under the operating system's temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { pipePrograms } from "#node/functions/pipe-programs.function";

describe("pipePrograms", () => {
  it("pipes the first program's output into the second's input", async () => {
    const folder = mkdtempSync(join(tmpdir(), "runway-pipe-"));
    await pipePrograms(
      { command: "/bin/sh", args: ["-c", "printf 'one\\ntwo\\n'"] },
      { command: "/bin/sh", args: ["-c", 'cat > "$1"', "sh", join(folder, "out")] },
    );
    expect(readFileSync(join(folder, "out"), "utf8")).toBe("one\ntwo\n");
  });

  it("names a program that fails, with its standard error", async () => {
    await expect(
      pipePrograms(
        { command: "/bin/sh", args: ["-c", "printf data"] },
        { command: "/bin/sh", args: ["-c", "cat >/dev/null; echo 'no space left' >&2; exit 3"] },
      ),
    ).rejects.toThrow("/bin/sh -c exited with 3: no space left");
  });

  it("names a program that cannot start", async () => {
    await expect(
      pipePrograms(
        { command: "/bin/sh", args: ["-c", "printf data"] },
        { command: "/nonexistent/stackra-test-program", args: [] },
      ),
    ).rejects.toThrow("/nonexistent/stackra-test-program could not start");
  });
});
