/**
 * Stackra file contract:
 * Purpose: `loadAgentsConfig(root)`, the repository's agent configuration resolved: `.agents/agents.yaml` (the key
 *          scheme of its tracker, the specs folder, the bug folder and the rule set; a repository without the file gets
 *          any `<letters>-<n>` key, `.agents/specs` and the neutral rules), the task types of `.agents/routing.yaml`,
 *          the placeholders of `.agents/templates/spec-template.md` and `plan-template.md`, and the vague words of
 *          `.agents/quality-words.yaml` (`words: [{ word, example }]`).
 * Boundary: reads those files only; throws `AgentsConfigError` for an invalid config or words file, never guesses.
 * Runtime: node
 * Governing contract: ADR 0502; ADR 0120; ADR 0065 (decision 5); STA-1945 (FR-28, FR-29); STA-2941.
 */
import { join } from "node:path";

import { parse } from "yaml";

import { SPEC_RULE_SETS } from "#core/constants/spec-rule-sets.constant";
import { DEFAULT_SPECS_DIR } from "#core/constants/default-specs-dir.constant";
import { keyScheme } from "#core/functions/key-scheme.function";
import { taskRoutes } from "#core/functions/task-routes.function";
import { templatePlaceholders } from "#core/functions/template-placeholders.function";
import { AGENTS_CONFIG_FILE } from "#node/constants/agents-config-file.constant";
import { AGENTS_CONFIG_SCHEMA } from "#node/constants/agents-config-schema.constant";
import { AgentsConfigError } from "#node/errors/agents-config.error";
import { readIf } from "#node/functions/read-if.function";
import type { AgentsConfig } from "#node/types/agents-config.type";

/** A YAML file's data, or an `AgentsConfigError` naming it. */
const yamlOf = (root: string, rel: string): unknown => {
  const text = readIf(join(root, rel));
  if (!text) return undefined;
  try {
    return parse(text) as unknown;
  } catch (error) {
    throw new AgentsConfigError(`${rel}: ${(error as Error).message}`);
  }
};

/** The vague words of `.agents/quality-words.yaml`. */
const wordsOf = (root: string): string[] => {
  const data = yamlOf(root, ".agents/quality-words.yaml") as { words?: unknown } | undefined;
  if (data === undefined || data === null) return [];
  if (!Array.isArray(data.words))
    throw new AgentsConfigError(
      ".agents/quality-words.yaml: `words` must be a list of { word, example }",
    );
  return data.words
    .map((w: unknown) => String((w as { word?: unknown } | null)?.word ?? ""))
    .filter(Boolean);
};

/**
 * The repository's resolved agent configuration.
 *
 * @param root - the repository's root.
 * @returns the resolved configuration.
 * @throws AgentsConfigError when `.agents/agents.yaml` or `.agents/quality-words.yaml` is invalid.
 * @example
 * loadAgentsConfig("/repo").keys.folderKey("sta-12-billing"); // "sta-12"
 */
export function loadAgentsConfig(root: string): AgentsConfig {
  const raw = yamlOf(root, AGENTS_CONFIG_FILE) ?? {};
  const parsed = AGENTS_CONFIG_SCHEMA.safeParse(raw);
  if (!parsed.success)
    throw new AgentsConfigError(
      `${AGENTS_CONFIG_FILE}: ${parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ")}`,
    );
  const { tracker, specs = {} } = parsed.data;
  const specsDir = specs.dir ?? DEFAULT_SPECS_DIR;
  return {
    keys: keyScheme(tracker),
    rules: SPEC_RULE_SETS[specs.rules ?? "neutral"],
    specsDir,
    bugsDir: specs.bugsDir ?? `${specsDir}/bugs`,
    known: taskRoutes(readIf(join(root, ".agents/routing.yaml"))),
    marks: templatePlaceholders(
      ["spec-template", "plan-template"].map((n) =>
        readIf(join(root, ".agents/templates", `${n}.md`)),
      ),
    ),
    words: wordsOf(root),
  };
}
