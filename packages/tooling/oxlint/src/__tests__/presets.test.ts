/**
 * Stackra file contract:
 * Purpose: proves every preset in package.json `exports` exists, that base.jsonc loads every house JS plugin from a
 *          source file that exists and turns on every `stackra/*` rule at error, that @stackra/coding-standard is a
 *          peer, that the boundary preset still carries the two non-negotiable patterns (packages never import
 *          apps/services; no deep src imports), and that base.jsonc carries the rule-gap cheap set (stackra-229)
 *          and the B group rows B-1, B-2 and B-5 with no warn level left (stackra-230), plus B-3 (stackra-231)
 *          B-4 (stackra-232), B-6 and B-8 (stackra-233) and B-7 (stackra-234), and that the `.claude/hooks` links of
 *          agent hooks get their source's N-1 and N-10 exemptions (STA-2829); that the two error-ratchet rules are the
 *          declared offs, the boundary preset bans the telemetry vendor SDKs outside their homes, and
 *          preserve-caught-error stays on (STA-3950).
 * Boundary: test only; reads the preset files and the plugin's source as text, imports no workspace package.
 * Runtime: node (vitest)
 * Governing contract: ADR 0129; ADR 0421; docs/constitution/boundaries.md; rule-gap list N-1 to N-10, B-1 to B-8.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  exports: Record<string, string>;
};

describe("@stackra/oxlint-config presets", () => {
  for (const [subpath, file] of Object.entries(pkg.exports)) {
    it(`${subpath} → ${file} exists`, () => {
      expect(existsSync(join(root, file))).toBe(true);
    });
  }

  it("base.jsonc loads every JS plugin through a shipped loader whose source file exists here", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    const plugins = /"jsPlugins":\s*\[([^\]]*)\]/.exec(text)?.[1] ?? "";
    const paths = [...plugins.matchAll(/"([^"]+)"/g)].map((match) => match[1] ?? "");
    expect(paths).toEqual(["./plugins/stackra.mjs", "./plugins/feature-flags.mjs"]);
    for (const path of paths) {
      const loader = join(root, "src", path);
      const loaderText = readFileSync(loader, "utf8");
      const source = /new URL\(\s*"([^"]+)"/.exec(loaderText)?.[1] ?? "";
      // Inside this repository the loader takes the source; a consumer falls back to the package it names.
      expect(existsSync(join(loader, "..", source))).toBe(true);
      expect(loaderText).toMatch(/: "@stackra\/(coding-standard|feature-flags\/lint)"\)/);
    }
    expect(text).toContain('"feature-flags/no-plan-targeting": "error"');
  });

  it("base.jsonc lists every rule @stackra/coding-standard registers, at error (no-raw-env at warn; the two error-ratchet rules off)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    const plugin = readFileSync(
      join(
        root,
        "..",
        "..",
        "developer",
        "coding-standard",
        "src",
        "core",
        "constants",
        "stackra-plugin.constant.ts",
      ),
      "utf8",
    );
    const registered = [...plugin.matchAll(/^ {4}"([a-z-]+)": [A-Z_]+_RULE,$/gm)].map(
      (match) => match[1],
    );
    const enabled = [...text.matchAll(/^ {4}"stackra\/([a-z-]+)": "(?:error|warn|off)"/gm)].map(
      (match) => match[1],
    );
    // The two declared offs: the error rules run per member through `stackra error-ratchet` and its baseline until
    // the debt reaches zero (ADR 0232 enforcement amendment 2026-12-09, STA-3950).
    expect(
      [...text.matchAll(/^ {4}"stackra\/([a-z-]+)": "off"/gm)].map((match) => match[1]).sort(),
    ).toEqual(["no-raw-throw", "no-silent-catch"]);
    // The one warn: no-raw-env, until the raw env reads are migrated (ADR 0173 amendment 2026-11-04).
    expect([...text.matchAll(/"stackra\/([a-z-]+)": "warn"/g)].map((match) => match[1])).toEqual([
      "no-raw-env",
    ]);
    expect(registered.length).toBeGreaterThan(0);
    expect([...enabled].sort()).toEqual([...registered].sort());
  });

  it("package.json ships the loaders and names both plugin packages as peers, so a consumer installs them", () => {
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      files?: string[];
      peerDependencies?: Record<string, string>;
    };
    expect(manifest.files).toContain("src/plugins/*.mjs");
    expect(manifest.peerDependencies?.["@stackra/coding-standard"]).toBeDefined();
    expect(manifest.peerDependencies?.["@stackra/feature-flags"]).toBeDefined();
  });

  it("boundaries.jsonc bans the telemetry vendor SDKs in every pattern list but the homes' drivers (STA-3950)", () => {
    const text = readFileSync(join(root, "src", "boundaries.jsonc"), "utf8");
    const lists = text.split('"patterns": [').slice(1);
    const banned = lists.filter((list) => list.includes('"@opentelemetry/sdk-*"'));
    // The three exemption blocks at the end (core, node and native drivers of the homes) leave the ban out.
    expect(lists.length - banned.length).toBe(3);
    expect(banned.length).toBeGreaterThan(20);
    for (const vendor of ["@sentry/*", "pino", "winston", "dd-trace", "posthog-*"])
      expect(banned.every((list) => list.includes(`"${vendor}"`))).toBe(true);
    expect(text).toContain('"**/packages/foundation/errors/src/core/drivers/**/*.ts"');
  });

  it("base.jsonc keeps preserve-caught-error on through the suspicious category (STA-3950)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    expect(text).toContain('"suspicious": "error"');
    for (const preset of ["base", "node", "boundaries", "decorators", "react"])
      expect(readFileSync(join(root, "src", `${preset}.jsonc`), "utf8")).not.toContain(
        "preserve-caught-error",
      );
  });

  it("boundaries.jsonc keeps the tier rule", () => {
    const text = readFileSync(join(root, "src", "boundaries.jsonc"), "utf8");
    expect(text).toContain('"**/apps/**"');
    expect(text).toContain('"@stackra/*/src/*"');
  });

  it("base.jsonc carries the rule-gap cheap set at error (stackra-229)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    for (const rule of [
      "no-console",
      "typescript/prefer-ts-expect-error",
      "array-callback-return",
      "no-fallthrough",
      "no-loop-func",
      "oxc/no-accumulating-spread",
      "typescript/no-dynamic-delete",
      "typescript/prefer-for-of",
      "prefer-const",
      "import/no-duplicates",
      "unicorn/prefer-set-has",
      "unicorn/consistent-date-clone",
      "react/rules-of-hooks",
      "react/jsx-no-target-blank",
      "react/button-has-type",
      "react/no-array-index-key",
    ])
      expect(text).toContain(`"${rule}": "error"`);
    expect(text).toContain('"typescript/ban-ts-comment"');
    expect(text).toContain('"ts-ignore": true');
    expect(text).toContain('"ts-expect-error": true');
    expect(text).toContain('"ts-expect-error": "allow-with-description"');
    expect(text).toContain('"plugins": ["react", "jsx-a11y"]');
    expect(text).toContain('"**/tools/scripts/*.mjs"');
  });

  it("base.jsonc leaves no rule at warn and carries B-1, B-2 and B-5 at error (stackra-230)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    expect(text).toContain('"categories": { "correctness": "error", "suspicious": "error" }');
    for (const preset of ["base", "node", "boundaries", "decorators", "react"])
      expect(
        readFileSync(join(root, "src", `${preset}.jsonc`), "utf8").replace(
          '"stackra/no-raw-env": "warn"',
          "",
        ),
      ).not.toMatch(/"warn"/);
    expect(text).toContain(
      '"unicorn/no-array-sort": ["error", { "allowExpressionStatement": true }]',
    );
    for (const rule of [
      "react/exhaustive-deps",
      "no-promise-executor-return",
      "unicorn/prefer-code-point",
      "unicorn/prefer-structured-clone",
      "unicorn/prefer-spread",
    ])
      expect(text).toContain(`"${rule}": "error"`);
  });

  it("base.jsonc carries the B-3 autofix sweep at error and keeps number-literal-case off (stackra-231)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    for (const rule of [
      "unicorn/numeric-separators-style",
      "unicorn/switch-case-braces",
      "unicorn/prefer-string-replace-all",
      "unicorn/catch-error-name",
    ])
      expect(text).toContain(`"${rule}": "error"`);
    // oxfmt prints hex digits lowercase, so the rule's uppercase demand would fight the formatter.
    expect(text).toContain('"unicorn/number-literal-case": "off"');
  });

  it("base.jsonc requires property signatures, closing the port bivariance hole (B-4, stackra-232)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    expect(text).toContain('"typescript/method-signature-style": ["error", "property"]');
  });

  it("base.jsonc carries the B-6 React hygiene and B-8 JSX literal rules (stackra-233)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    expect(text).toContain('"eqeqeq": ["error", "smart"]');
    expect(text).toContain('"no-param-reassign": ["error", { "props": true }]');
    for (const rule of ["react/display-name", "react/only-export-components"])
      expect(text).toContain(`"${rule}": "error"`);
    expect(text).toMatch(/"react\/jsx-no-literals": \[\s*"error",\s*\{\s*"ignoreProps": true/);
    // Tests, stories and e2e specs render fixture text and anonymous stand-ins.
    expect(text).toContain(
      '"rules": { "react/jsx-no-literals": "off", "react/display-name": "off" }',
    );
    // Decided off by class: status live regions, React Native views and house components have no tag to prefer.
    expect(text).toContain('"jsx-a11y/prefer-tag-over-role": "off"');
  });

  it("base.jsonc requires explicit module boundary types in packages, not apps or tests (B-7, stackra-234)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    expect(text).toContain('"typescript/explicit-module-boundary-types": "error"');
    expect(text).toContain('"rules": { "typescript/explicit-module-boundary-types": "off" }');
    const override =
      /"files": \[([^\]]*)\],\s*"rules": \{ "typescript\/explicit-module-boundary-types": "off" \}/.exec(
        text,
      )?.[1];
    for (const glob of [
      "**/apps/**",
      "**/workers/**",
      "**/tools/**",
      "**/__tests__/**",
      "**/*.test.*",
    ])
      expect(override).toContain(`"${glob}"`);
    expect(override).not.toContain('"**/packages/**"');
  });

  /**
   * A created app's first commit stages `.claude/hooks/guard.mjs`, the link `stackra agents sync` makes to
   * `.agents/hooks/guard.mjs`, and its pre-commit oxlint lints the link under that path. Without the `.claude/hooks`
   * globs the one-declaration rule refused the guard there, so every `stackra create` app's first commit failed
   * (STA-2829). The link must be treated exactly like its source in both overrides.
   */
  it("base.jsonc treats the .claude/hooks links of agent hooks like their .agents/hooks source (N-1, N-10)", () => {
    const text = readFileSync(join(root, "src", "base.jsonc"), "utf8");
    const filesOf = (rules: string): string =>
      new RegExp(`"files": \\[([^\\]]*)\\],\\s*"rules": \\{ ${rules} \\}`).exec(text)?.[1] ?? "";
    const oneDeclaration = filesOf('"stackra/one-declaration-per-file": "off"');
    expect(oneDeclaration).toContain('"**/.agents/hooks/*.mjs"');
    expect(oneDeclaration).toContain('"**/.claude/hooks/*.mjs"');
    const noConsole = filesOf('"no-console": "off"');
    expect(noConsole).toContain('"**/.agents/hooks/**"');
    expect(noConsole).toContain('"**/.claude/hooks/**"');
  });
});
