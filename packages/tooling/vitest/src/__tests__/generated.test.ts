/**
 * Stackra file contract:
 * Purpose: proves `loadGeneratedConfig`: a member with no `.stackra/` still loads its Vitest config (the decorators
 *          preset rooted at the member, the unit tier, no setup file, one warning naming `pnpm gen`), a member with
 *          gen's config gets that config, and Vitest itself loads a member config written this way where the static
 *          import of `./.stackra/vitest.config` fails (STA-2939).
 * Boundary: test only; writes throwaway members under the OS temp folder and removes them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0295 (decision 5); ADR 0022 (test placement); STA-2939.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterEach, describe, expect, it } from "vitest";
import { resolveConfig } from "vitest/node";

import { loadGeneratedConfig } from "../generated.ts";

const members: string[] = [];

/** A throwaway member folder; with `generated`, its `.stackra/vitest.config.ts` holds that source. */
function member(generated?: string): string {
  const root = mkdtempSync(join(tmpdir(), "stackra-vitest-member-"));
  members.push(root);
  // A member is an ES module package, as every Stackra member is; the config bundler reads `type` from here.
  writeFileSync(join(root, "package.json"), '{ "type": "module" }\n');
  if (generated !== undefined) {
    mkdirSync(join(root, ".stackra"));
    writeFileSync(join(root, ".stackra/vitest.config.ts"), generated);
  }
  return root;
}

/** The generated config's URL in `root`, as a member config names it. */
const generatedUrl = (root: string): URL => pathToFileURL(join(root, ".stackra/vitest.config.ts"));

/** Vitest's own config resolution of the member at `root`, as `vitest run` there does it. */
const load = (root: string) =>
  resolveConfig({ root, config: join(root, "vitest.config.ts"), watch: false });

afterEach(() => {
  for (const root of members.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("loadGeneratedConfig", () => {
  it("stands in for a missing generated config with the member-rooted unit tier and warns once", async () => {
    const root = member();
    const warnings: string[] = [];

    const config = await loadGeneratedConfig(generatedUrl(root), (message) =>
      warnings.push(message),
    );
    await loadGeneratedConfig(generatedUrl(root), (message) => warnings.push(message));

    expect(config.root).toBe(`${root}/`);
    expect(config.test?.include).toContain("src/**/__tests__/**/*.test.{ts,tsx}");
    expect(config.test?.exclude).toContain("**/*.{int,contract,e2e,load}.test.{ts,tsx}");
    expect(config.test?.setupFiles).toBeUndefined();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("pnpm gen");
  });

  it("returns gen's config when it exists, without a warning", async () => {
    const root = member(
      'export default { test: { name: "from-gen", setupFiles: [".stackra/vitest.setup.ts"] } };\n',
    );
    const warnings: string[] = [];

    const config = await loadGeneratedConfig(generatedUrl(root), (message) =>
      warnings.push(message),
    );

    expect(config.test?.name).toBe("from-gen");
    expect(config.test?.setupFiles).toEqual([".stackra/vitest.setup.ts"]);
    expect(warnings).toEqual([]);
  });
});

describe("a member vitest.config.ts on a fresh checkout", () => {
  const helper = fileURLToPath(new URL("../generated.ts", import.meta.url));

  it("loads through Vitest when it merges gen's config with loadGeneratedConfig", async () => {
    const root = member();
    writeFileSync(
      join(root, "vitest.config.ts"),
      `import { loadGeneratedConfig } from ${JSON.stringify(helper)};\n\n` +
        "export default await loadGeneratedConfig(\n" +
        '  new URL("./.stackra/vitest.config.ts", import.meta.url),\n' +
        "  () => {},\n" +
        ");\n",
    );

    const resolved = await load(root);

    expect(resolved.root).toBe(root);
    expect(resolved.test?.include).toContain("src/**/__tests__/**/*.test.{ts,tsx}");
  });

  it("fails to load when it imports gen's config statically (the bug this guards)", async () => {
    const root = member();
    writeFileSync(
      join(root, "vitest.config.ts"),
      'import generated from "./.stackra/vitest.config";\n\nexport default generated;\n',
    );

    await expect(load(root)).rejects.toThrow(/\.stackra\/vitest\.config/);
  });
});
