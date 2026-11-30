/**
 * Stackra file contract:
 * Purpose: `loadGeneratedConfig(url)`, which an authored member `vitest.config.ts` calls instead of importing gen's
 *          `./.stackra/vitest.config` statically: it loads the generated config when it exists and otherwise returns
 *          what gen would write minus the generated setup (the decorators preset, the member root, the unit tier),
 *          with one warning naming `pnpm gen`. A fresh checkout, the VS Code Vitest extension and a root `projects`
 *          run then load every member's config before `stackra gen` has run (STA-2939).
 * Boundary: reads the file system once per call and imports the generated file at run time (a URL the config bundler
 *           never resolves); it never runs gen. Without the generated setup, a test that needs the member's wiring,
 *           registrations or `#stackra/*` modules still fails, so the warning says what to run.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5: gen writes every tool file into `.stackra/`); ADR 0182 (test tiers);
 *                     STA-2939.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { mergeConfig, type ViteUserConfig as UserConfig } from "vitest/config";

import { stackraVitestDecorators } from "../constants/stackra-vitest-decorators.constant.ts";

/** Writes one warning line to standard error, where Vitest and the editor extension show config output. */
const writeWarning = (message: string): void => {
  process.stderr.write(`${message}\n`);
};

/** The member folders already warned about, so a config loaded twice (projects, watch) warns once. */
const warned = new Set<string>();

/**
 * Gen's Vitest config of a member, or the stand-in before `stackra gen` has run.
 *
 * @param url - the generated config, `new URL("./.stackra/vitest.config.ts", import.meta.url)` from the member root; the
 *   literal path is what gen looks for to keep an authored root config (`shim_authored`).
 * @param warn - where the missing-config warning goes; standard error unless a test captures it.
 * @returns the generated config, or the decorators preset rooted at the member with the unit tier and no setup file.
 * @example
 * // vitest.config.ts of a package
 * const generated = await loadGeneratedConfig(new URL("./.stackra/vitest.config.ts", import.meta.url));
 * export default mergeConfig(generated, defineConfig(withCoverage({ test: { include: [...] } })));
 */
export async function loadGeneratedConfig(
  url: URL,
  warn: (message: string) => void = writeWarning,
): Promise<UserConfig> {
  if (existsSync(url)) {
    const loaded = (await import(url.href)) as { readonly default: UserConfig };
    return loaded.default;
  }
  // `.stackra/vitest.config.ts` sits one folder below the member root.
  const root = fileURLToPath(new URL("..", url));
  if (!warned.has(root)) {
    warned.add(root);
    warn(
      `[stackra] ${fileURLToPath(url)} is missing: \`stackra gen\` has not run in this member. Loading the ` +
        "decorators preset without the generated setup; run `pnpm gen` at the repository root before tests " +
        "that need the wiring, registrations or #stackra/* modules.",
    );
  }
  return mergeConfig(stackraVitestDecorators, {
    root,
    test: {
      include: ["src/**/__tests__/**/*.test.{ts,tsx}"],
      exclude: ["**/*.{int,contract,e2e,load}.test.{ts,tsx}"],
    },
  });
}
