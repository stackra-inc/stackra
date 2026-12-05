/**
 * Stackra file contract:
 * Purpose: unit tests of `checkJsonConfigs` for starter overlay sources (loop 1 amendment, item A29): in a repository
 *          that ships a starter (`stackra.starter.yaml` at the root), a file under `starter/<profile>/` is the source
 *          of the file `stackra create` writes at the path after that prefix, so it is held to that target's rule and
 *          needs no `.overlay` rename; without the manifest, `starter/` is an ordinary folder.
 * Boundary: test only; pure paths.
 * Runtime: node (vitest)
 * Governing contract: the JSON vs JSONC rule (STA-299); ADR 0515 (decision 5, the starter's overlays); ADR 0022.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkJsonConfigs } from "#node/functions/check-json-configs.function";

/** The overlay sources the template held before it renamed them to `<target>.overlay` (L51). */
const OVERLAYS = [
  "starter/minimal/.claude/settings.json",
  "starter/minimal/.claude/launch.json",
  "starter/minimal/.vscode/tasks.json",
  "starter/minimal/.oxfmtrc.jsonc",
  "starter/internal/.oxfmtrc.jsonc",
];

describe("checkJsonConfigs on starter overlay sources", () => {
  it("holds each overlay source to its target's rule in a repository that ships a starter", () => {
    expect(checkJsonConfigs(["stackra.starter.yaml", ...OVERLAYS])).toEqual([]);
  });

  // The target rule still bites: a source whose target is a JSONC-capable config is a finding, under its own path.
  it("still reports an overlay source whose target the rule refuses", () => {
    expect(checkJsonConfigs(["stackra.starter.yaml", "starter/minimal/tools/x.json"])).toEqual([
      "starter/minimal/tools/x.json: convert to .yaml (or .jsonc if its reader has no YAML support), or add it to MUST_STAY_JSON with the reason",
    ]);
  });

  // Only a repository with the starter manifest has overlay sources; elsewhere `starter/` gets no special case.
  it("treats starter/ as an ordinary folder without stackra.starter.yaml", () => {
    expect(checkJsonConfigs(OVERLAYS)).toHaveLength(OVERLAYS.length);
  });
});
