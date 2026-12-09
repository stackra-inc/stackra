/**
 * Stackra file contract:
 * Purpose: unit tests of `shellWordOf` (STA-3273): a plain value stays as it is; a value with a space, a quote, `$`,
 *          `;`, a backtick, a glob or a line break is one single-quoted word whose own quotes are closed and reopened;
 *          the empty value is `''`; a NUL byte is refused. A real `sh` reads each quoted word back as the value.
 * Boundary: test only; runs `/bin/sh -c` with `printf` on test strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { execFileSync } from "node:child_process";

import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { shellWordOf } from "#core/functions/shell-word-of.function";

/** Values a shell would read specially if they were not quoted. */
const AWKWARD = [
  "{{.Service}} {{.Status}}",
  "it's",
  "$HOME",
  "a;rm -rf /",
  "`id`",
  "*.yaml",
  "two\nlines",
  "",
  "'",
];

describe("shellWordOf", () => {
  it("keeps a plain value as it is", () => {
    expect(shellWordOf("compose.yaml")).toBe("compose.yaml");
    expect(shellWordOf("/srv/stackra/acme/production/compose:/app")).toBe(
      "/srv/stackra/acme/production/compose:/app",
    );
    expect(shellWordOf("--wait-timeout=180")).toBe("--wait-timeout=180");
  });

  it("single-quotes a value a shell would split or expand", () => {
    expect(shellWordOf("{{.Service}} {{.Status}}")).toBe("'{{.Service}} {{.Status}}'");
    expect(shellWordOf("it's")).toBe(String.raw`'it'\''s'`);
    expect(shellWordOf("")).toBe("''");
  });

  it("is read back by sh as exactly the value, one word each", () => {
    const script = `printf '%s\\0' ${AWKWARD.map((value) => shellWordOf(value)).join(" ")}`;
    const words = execFileSync("/bin/sh", ["-c", script], { encoding: "utf8" }).split("\0");
    expect(words.slice(0, -1)).toEqual(AWKWARD);
  });

  it("refuses a NUL byte", () => {
    expect(() => shellWordOf("a\0b")).toThrow(RunwayUnresolvedError);
  });
});
