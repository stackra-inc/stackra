/**
 * Stackra file contract:
 * Purpose: `LAYOUT_TEMPLATES`, the root entries each repository template holds (`neutral`: figentra/neutral-template,
 *          `stackra`: the Stackra app template every starter profile is cut from), which the layout check allows
 *          without a declaration.
 * Boundary: data only; `checkRepositoryLayout` reads it. An entry here is allowed, never required
 *           (the required entries are the layout rule's own list).
 * Runtime: node
 * Governing contract: ADR 0526 (decision 4); ADR 0528 (decision 1); the owner's ruling of 2026-12-04 that Flow and the
 *                     spec gate are retired (loop 1 amendment, items A19 and A61).
 */

/**
 * What every template holds: the shared layout, the agent surfaces (`.mcp.yaml`, OpenCode's config and plugins) and
 * the files a pnpm workspace needs (ADR 0528 d1).
 */
const NEUTRAL = [
  ".agents",
  ".changeset",
  ".claude",
  ".commitlintrc.yaml",
  ".editorconfig",
  // deprecated: Figentra Flow's folder and config. Flow is retired (2026-12-04) and nothing reads them; they stay
  // allowed for one release (0.34.0) so a repository can delete them on its own schedule. Drop both after 0.34.0.
  ".flow",
  ".gitattributes",
  ".github",
  ".gitignore",
  ".gitleaks.toml",
  ".gitleaksignore",
  ".mcp.yaml",
  ".node-version",
  ".npmrc",
  ".opencode",
  ".oxfmtrc.jsonc",
  ".oxlintrc.jsonc",
  ".pnpmfile.mjs",
  "AGENTS.md",
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "cspell.config.yaml",
  "docs",
  // deprecated with `.flow` above: allowed for one release, read by nothing.
  "flow.config.json",
  "knip.jsonc",
  // The agent index (master plan 2026-11-07, Phase 0 step 8). The dated STATE.md snapshot left with STA-2940.
  "llms.txt",
  "lefthook.yml",
  "mise.toml",
  "opencode.jsonc",
  "osv-scanner.toml",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "renovate.json5",
  "turbo.jsonc",
];

/**
 * Root entries per preset. A member folder (from `pnpm-workspace.yaml`), `tools/` with its README and the
 * entries a repository declares in its package.json `stackra.layout.allow` are added per repository.
 */
/** The stackra template's root: the Stackra app template, and so the root of every app `stackra create` writes. */
const STACKRA = Object.freeze([
  ...NEUTRAL,
  ".easignore",
  ".markdownlint.yaml",
  ".vscode",
  "NOTICE",
  "assets",
  "brand.json",
  "runway.yaml",
  "stackra.lock.yaml",
]);

/** The root entries of each template, by the name `.agents/agents.yaml`'s `template` gives it. */
export const LAYOUT_TEMPLATES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  neutral: Object.freeze(NEUTRAL),
  stackra: STACKRA,
  // deprecated: the Flow preset package's name for the stackra template, kept for one release (0.34.0) for a
  // repository whose `.agents/agents.yaml` still names it. Drop it after 0.34.0.
  "@stackra/flow-preset": STACKRA,
});
