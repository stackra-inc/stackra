/**
 * Stackra file contract:
 * Purpose: `DESIGN_TOOLS`, the seven design tools `stackra mcp` serves, in the order `tools/list` returns them:
 *          `design_components`, `design_component`, `design_search`, `design_icons`, `design_tokens`, `design_rules`
 *          and `design_check`. The names, descriptions, inputs and answers are those of the stackra-design kit's MCP,
 *          so an agent's prompts keep working when the kit's server is replaced by `stackra mcp`.
 * Boundary: data only; every tool only reads (`design_check` runs the project's compiler with `--noEmit`). Each input
 *           is a strict zod schema: an unknown argument is refused.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); STA-3660.
 */
import { z } from "zod";

import { designCheck } from "#node/design/functions/design-check.function";
import { designComponent } from "#node/design/functions/design-component.function";
import { designComponents } from "#node/design/functions/design-components.function";
import { designIcons } from "#node/design/functions/design-icons.function";
import { designRules } from "#node/design/functions/design-rules.function";
import { designSearch } from "#node/design/functions/design-search.function";
import { designTokens } from "#node/design/functions/design-tokens.function";
import type { DesignTool } from "#node/design/types/design-tool.type";

const COMPONENTS_INPUT = z.strictObject({
  category: z
    .string()
    .optional()
    .describe(
      'A category id or title, for example "actions" or "Data display". Call with no input to see them.',
    ),
  platform: z
    .enum(["web", "native"])
    .optional()
    .describe("Only components that exist on this platform."),
});

const COMPONENT_INPUT = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(80)
    .describe('The component name, for example "Button". Case and spacing do not matter.'),
});

const SEARCH_INPUT = z.strictObject({
  query: z
    .string()
    .min(1)
    .max(200)
    .describe(
      'Words for what you need, for example "approve request", "loading placeholder" or "isLoading".',
    ),
  limit: z.int().min(1).max(50).default(10).describe("The most results to return."),
});

const ICONS_INPUT = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe(
      'An icon name, for example "circle-check". Without it, the default names are listed.',
    ),
});

const TOKENS_INPUT = z.strictObject({
  prefix: z
    .string()
    .min(1)
    .max(80)
    .optional()
    .describe(
      'Only variables whose name starts with this, for example "--radius" or "--color". Without it, only groups ' +
        "and counts are returned.",
    ),
  scheme: z
    .enum(["light", "dark"])
    .optional()
    .describe("Show the values for this colour scheme only."),
  limit: z
    .int()
    .min(1)
    .max(500)
    .default(100)
    .describe("The most variables to return when a prefix or scheme is given."),
});

const RULES_INPUT = z.strictObject({});

const CHECK_INPUT = z.strictObject({
  path: z
    .string()
    .min(1)
    .max(500)
    .describe(
      'A board file or a folder of boards under the working directory, for example "boards" or ' +
        '"src/boards/approvals.board.tsx".',
    ),
  tsconfig: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe(
      "The tsconfig for the type check, relative to the project folder. Default: the tsconfig.json nearest above " +
        "the path.",
    ),
});

/** The design tools, in `tools/list` order. */
export const DESIGN_TOOLS: readonly DesignTool[] = [
  {
    name: "design_components",
    description:
      "List the Stackra UI components. With no input: every component name grouped by category, no descriptions. " +
      "With category or platform: the matching components with a one-line description each.",
    input: COMPONENTS_INPUT,
    run: designComponents,
  } satisfies DesignTool<typeof COMPONENTS_INPUT>,
  {
    name: "design_component",
    description:
      "Describe one Stackra UI component: purpose, import line for web and native, platforms, status, parts and " +
      "props (name, type, required, default, description). An unknown name returns the nearest names.",
    input: COMPONENT_INPUT,
    run: designComponent,
  } satisfies DesignTool<typeof COMPONENT_INPUT>,
  {
    name: "design_search",
    description:
      "Search the Stackra UI components by what they do: name words, title, keywords, category, prop names, " +
      "descriptions and prop descriptions, matching word stems (approve, approval). Returns the best matches, " +
      "scored, with the reasons they matched.",
    input: SEARCH_INPUT,
    run: designSearch,
  } satisfies DesignTool<typeof SEARCH_INPUT>,
  {
    name: "design_icons",
    description:
      "Icon names that draw by default in @stackra/ui. With a name: whether it draws by default on web and on " +
      "native. Without: the default names. Any other name must be registered by the app, or it draws nothing.",
    input: ICONS_INPUT,
    run: designIcons,
  } satisfies DesignTool<typeof ICONS_INPUT>,
  {
    name: "design_tokens",
    description:
      "Theme variables of the Stackra web theme. With no input: groups and counts only. With a prefix (for example " +
      "--radius) and optionally a scheme (light or dark): the matching variables with their values per scope.",
    input: TOKENS_INPUT,
    run: designTokens,
  } satisfies DesignTool<typeof TOKENS_INPUT>,
  {
    name: "design_rules",
    description:
      "The hard rules for building UI with Stackra (the numbered rules of the stackra-ui skill), each with its " +
      "reason. Read at run time from SKILL.md.",
    input: RULES_INPUT,
    run: designRules,
  } satisfies DesignTool<typeof RULES_INPUT>,
  {
    name: "design_check",
    description:
      "Check a board file or folder against the Stackra rules: type check, imports, raw colours and elements, " +
      "inline styles, HeroUI prop names, one main action and icon names. Returns findings with file, line, rule " +
      "and the Stackra way. Reads only under the working directory; writes nothing. ok is false when there is any " +
      "error.",
    input: CHECK_INPUT,
    run: designCheck,
  } satisfies DesignTool<typeof CHECK_INPUT>,
];
