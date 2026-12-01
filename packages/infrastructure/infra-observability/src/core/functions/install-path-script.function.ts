/**
 * Stackra file contract:
 * Purpose: `installPathScript(registry, name)`, the Playwright scenario of an install-path uptime monitor: it takes
 *          the path `npm install <name>` takes on the registry (the `latest` dist-tag, that version's manifest, then
 *          its tarball) and fails on the first step that does not answer, naming it. Better Stack runs it from outside
 *          every `checkFrequencySeconds` (a `playwright` monitor), so a registry that answers `/-/ping` but can no
 *          longer serve the newest release still pages whoever is on call.
 * Boundary: pure: returns the script text; runs nothing. Anonymous reads only (the registry serves public packages
 *           without a token), so the script holds no credential. Values reach the text through `JSON.stringify`.
 * Runtime: isomorphic
 * Governing contract: ADR 0185 (decision 1: Better Stack runs on-call), ADR 0184, ADR 0453 (the registry every buyer
 *                     installs from). STA-2955.
 */

/**
 * The Playwright scenario that installs `name@latest` from `registry`, step by step.
 *
 * @param registry - the registry URL (`https://npm.stackra.figentra.com/`); a missing trailing slash is added.
 * @param name - the package (`@stackra/cli`).
 * @example
 * installPathScript("https://npm.stackra.figentra.com/", "@stackra/cli");
 * // "import { test, expect } from \"@playwright/test\";\n\ntest(\"@stackra/cli latest installs\", …"
 */
export function installPathScript(registry: string, name: string): string {
  const base = registry.endsWith("/") ? registry : `${registry}/`;
  return `import { test, expect } from "@playwright/test";

test(${JSON.stringify(`${name} latest installs`)}, async ({ request }) => {
  const registry = ${JSON.stringify(base)};
  const name = ${JSON.stringify(name)};
  const tags = await request.get(\`\${registry}-/package/\${name}/dist-tags\`);
  expect(tags.status(), "dist-tags").toBe(200);
  const latest = (await tags.json()).latest;
  expect(typeof latest, "the latest dist-tag").toBe("string");
  const manifest = await request.get(\`\${registry}\${name}/\${encodeURIComponent(latest)}\`);
  expect(manifest.status(), \`\${name}@\${latest}\`).toBe(200);
  const tarball = (await manifest.json()).dist?.tarball;
  expect(typeof tarball, "dist.tarball").toBe("string");
  const archive = await request.get(tarball);
  expect(archive.status(), tarball).toBe(200);
  expect((await archive.body()).length, "tarball bytes").toBeGreaterThan(0);
});
`;
}
