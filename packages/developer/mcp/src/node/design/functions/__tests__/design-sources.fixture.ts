/**
 * Stackra file contract:
 * Purpose: the fixtures the design tool tests share: a small components contract (`CONTRACT`: Button, ButtonGroup,
 *          DatePicker, Skeleton, DiffReview and RangeCalendar, with ApprovalCard as an unregistered part), a theme
 *          stylesheet (`THEME_CSS`), an icon registry (`iconRegistry`), a skill with hard rules (`SKILL_MD`), the
 *          in-memory `DesignSources` over them (`fakeSources`), and `withDir`/`write`, a throwaway folder in the OS
 *          temp directory that is removed afterwards; all of them through the one export `DESIGN_FIXTURES`.
 * Boundary: test only; writes only inside the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { parseDesignRules } from "#node/design/functions/parse-design-rules.function";
import { parseThemeTokens } from "#node/design/functions/parse-theme-tokens.function";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { UiContract } from "#node/design/types/ui-contract.type";
import type { UiProp } from "#node/design/types/ui-prop.type";

/** A prop of `part`. */
const prop = (part: string, name: string, type: string, description?: string): UiProp => ({
  part,
  name,
  type,
  required: false,
  default: null,
  kind: "prop",
  source: "api",
  ...(description === undefined ? {} : { description }),
});

/** A registered component. */
const component = (
  name: string,
  category: string,
  description: string,
  extra: Partial<UiContract["components"][number]> = {},
): UiContract["components"][number] => ({
  name,
  title: name.replaceAll(/([a-z])([A-Z])/g, "$1 $2"),
  slug: name.replaceAll(/([a-z])([A-Z])/g, "$1-$2").toLowerCase(),
  category,
  description,
  platforms: ["web", "native"],
  importLine: `import { ${name} } from "@stackra/ui/react";`,
  importLineNative: `import { ${name} } from "@stackra/ui/native";`,
  status: null,
  advanced: false,
  parts: [name],
  props: [],
  ...extra,
});

/** The components contract of the tests. */
const CONTRACT: UiContract = {
  meta: {
    installedVersion: "0.36.0",
    categories: [
      { id: "actions", title: "Actions" },
      { id: "data_display", title: "Data display" },
      { id: "feedback", title: "Feedback" },
      { id: "empty", title: "Empty" },
    ],
  },
  components: [
    component(
      "Button",
      "actions",
      "Triggers an action or an event. Use one main action per screen.",
      {
        props: [
          prop("Button", "isLoading", "boolean", "Shows a spinner while the action runs."),
          prop("Button", "variant", '"core" | "quiet"'),
        ],
      },
    ),
    component("ButtonGroup", "actions", "Groups related buttons.", {
      props: [{ ...prop("ButtonGroup", "label", "string"), required: true }],
    }),
    component("DatePicker", "data_display", "Picks one calendar date.", { platforms: ["web"] }),
    component("Skeleton", "feedback", "A shimmering stand-in while content loads.", {
      keywords: ["loading", "placeholder", "shimmer"],
    }),
    component("DiffReview", "data_display", "Shows a change set for review.", {
      keywords: ["approve", "review changes"],
    }),
    component("RangeCalendar", "data_display", "Picks a range of dates on request."),
  ],
  unregistered: [
    {
      name: "ApprovalCard",
      slug: "approval-card",
      registered: false,
      platforms: ["web"],
      importLine: 'import { ApprovalCard } from "@stackra/ui/react";',
      importLineNative: null,
      parts: ["ApprovalCard"],
      props: [
        prop("ApprovalCard", "onApprove", "() => void", "Called when the request is approved."),
      ],
    },
  ],
};

/** The theme stylesheet of the tests: root, theme, light, dark, a variant and a skipped media query. */
const THEME_CSS = [
  "/* the stackra theme */",
  ":root { --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px; --font: 'Inter', sans-serif; }",
  "@theme inline { --color-surface: var(--surface); }",
  '[data-theme="light"], :root:not([data-theme="dark"]) { --surface: #fff; --text: #111; }',
  '[data-theme="dark"] { --surface: #000; --text: #eee; }',
  '[data-material="glass"] { --surface: rgb(255 255 255 / 0.6); }',
  "@media (prefers-contrast: more) { :root { --text: #000; } }",
  ":root { --radius-md: 10px; }",
].join("\n");

/** A `ui-icons.constant.ts` that registers `names`. */
const iconRegistry = (names: readonly string[]): string =>
  `export const UI_ICONS = defineIconRegistry({\n${names.map((name) => `  "${name}": Icon,`).join("\n")}\n});\n`;

/** The skill of the tests, with two hard rules. */
const SKILL_MD = [
  "# stackra-ui",
  "",
  "## Hard rules",
  "",
  "1. Import components from @stackra/ui/react: the wrappers carry the Stackra props.",
  "2. One main action per screen",
  "",
  "## Next",
  "3. Not a rule.",
].join("\n");

/** In-memory sources over the fixtures, rooted at `cwd`. */
const fakeSources = (cwd = "/work"): DesignSources => {
  const location = {
    dir: "/work/node_modules/@stackra/ui",
    version: "0.36.0",
    workspaceChild: null,
  };
  return {
    cwd,
    components: () => CONTRACT,
    icons: () => ({
      web: ["check", "circle-check", "list", "chart-bar"],
      native: ["check", "circle-check", "list", "smartphone"],
      version: "0.36.0",
      location,
    }),
    tokens: () => ({
      ...parseThemeTokens(THEME_CSS),
      version: "0.36.0",
      location: { ...location, dir: "/work/node_modules/@stackra/tokens" },
    }),
    rules: () => parseDesignRules(SKILL_MD),
  };
};

/** Runs `body` with a fresh folder in the OS temp directory, removed afterwards whatever happens. */
function withDir<T>(body: (dir: string) => T): T {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "stackra-design-")));
  try {
    return body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Writes files (a path from `dir` to its text), making the folders. */
function write(dir: string, files: Readonly<Record<string, string>>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

/**
 * Every fixture of the design tool tests, as one export (ADR 0305 rules 10 to 13): a test destructures the ones it
 * uses, `const { fakeSources } = DESIGN_FIXTURES;`.
 */
export const DESIGN_FIXTURES = {
  CONTRACT,
  THEME_CSS,
  iconRegistry,
  SKILL_MD,
  fakeSources,
  withDir,
  write,
};
