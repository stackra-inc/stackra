/**
 * Stackra file contract:
 * Purpose: unit tests of `importsOnlyAgentsMd`: the generated `CLAUDE.md` and the starter's documented one (a file
 *          contract comment and the import) both only import `AGENTS.md`; a file with any rule or note beside the
 *          import, or without the import, does not (STA-3462, R5).
 * Boundary: test only; plain strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 9); STA-3462.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLAUDE_MD } from "#core/constants/claude-md.constant";
import { importsOnlyAgentsMd } from "#core/functions/imports-only-agents-md.function";

/** The `CLAUDE.md` the Stackra starter ships: its file contract, then the import. */
const STARTER_CLAUDE_MD = `<!--
Stackra file contract:
Purpose: Claude Code's entry file. Claude Code reads CLAUDE.md, not AGENTS.md, so this file only
         imports AGENTS.md (the \`@AGENTS.md\` line), where the rules for every coding agent live.
Boundary: the import only.
Runtime: none (read by Claude Code)
Governing contract: Stackra ADR 0007 (documentation standard)
-->

@AGENTS.md
`;

describe(importsOnlyAgentsMd, () => {
  /** The file sync writes, and the starter's documented equivalent. */
  it("accepts a file whose one line outside comments is the import", () => {
    expect(importsOnlyAgentsMd(CLAUDE_MD)).toBe(true);
    expect(importsOnlyAgentsMd(STARTER_CLAUDE_MD)).toBe(true);
    expect(importsOnlyAgentsMd("@AGENTS.md\r\n")).toBe(true);
  });

  /** A person's own instructions are never treated as the generated file. */
  it("refuses a file with anything beside the import, or without it", () => {
    expect(importsOnlyAgentsMd("@AGENTS.md\n\nAlways answer in French.\n")).toBe(false);
    expect(importsOnlyAgentsMd("my own notes\n")).toBe(false);
    expect(importsOnlyAgentsMd("<!-- only a comment -->\n")).toBe(false);
    expect(importsOnlyAgentsMd("@AGENTS.md\n@docs/more.md\n")).toBe(false);
  });
});
