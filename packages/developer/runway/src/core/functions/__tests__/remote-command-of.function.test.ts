/**
 * Stackra file contract:
 * Purpose: unit tests of `remoteCommandOf` (STA-3273): the line reads and exports each named variable from its standard
 *          input first, then changes to the folder, then `exec`s the program with every argument as one shell word; a
 *          variable that is not an upper-case name is refused. A real `sh` runs the line: the value arrives in the
 *          program's environment from standard input and is never in the line itself.
 * Boundary: test only; runs `/bin/sh -c` with `printenv` and `pwd` and a test value.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173 (no secret is an argument); STA-3273.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { remoteCommandOf } from "#core/functions/remote-command-of.function";

describe("remoteCommandOf", () => {
  it("reads each variable from standard input, then changes folder and execs the program", () => {
    expect(
      remoteCommandOf("docker", ["compose", "ps", "--format", "{{.Service}} {{.Status}}"], {
        cwd: "/srv/stackra/acme/production/compose",
        variables: ["STACKRA_DB_MIGRATOR_PASSWORD"],
      }),
    ).toBe(
      "IFS= read -r STACKRA_DB_MIGRATOR_PASSWORD && export STACKRA_DB_MIGRATOR_PASSWORD && cd /srv/stackra/acme/production/compose && exec docker compose ps --format '{{.Service}} {{.Status}}'",
    );
    expect(remoteCommandOf("sh", ["-c", "echo $1", "sh", "x y"])).toBe(
      "exec sh -c 'echo $1' sh 'x y'",
    );
  });

  it("hands the value to the program through standard input, never the line", () => {
    const folder = mkdtempSync(join(tmpdir(), "runway-remote-"));
    const value = "test value with 'quotes' and $dollars";
    const line = remoteCommandOf("sh", ["-c", 'printf "%s|" "$TEST_VALUE"; pwd'], {
      cwd: folder,
      variables: ["TEST_VALUE"],
    });
    expect(line).not.toContain("quotes");
    const output = execFileSync("/bin/sh", ["-c", line], {
      input: `${value}\n`,
      encoding: "utf8",
      env: { PATH: process.env["PATH"] ?? "/usr/bin:/bin" },
    });
    const [printed, where] = output.split("|");
    expect(printed).toBe(value);
    expect(where?.trim().endsWith(folder.split("/").at(-1) ?? "")).toBe(true);
  });

  it("refuses a variable that is not an upper-case name", () => {
    expect(() => remoteCommandOf("docker", [], { variables: ["x; id"] })).toThrow(
      RunwayUnresolvedError,
    );
  });
});
