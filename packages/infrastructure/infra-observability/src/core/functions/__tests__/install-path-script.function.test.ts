/**
 * Stackra file contract:
 * Purpose: unit tests of `installPathScript`: the scenario it writes, run against a stand-in `request`, passes when
 *          the dist-tag, the manifest of that version and its tarball all answer, fails naming the first step that
 *          does not, and carries hostile values only as JSON string literals.
 * Boundary: test only; runs the generated scenario with stand-ins for Playwright's `test` and `request`, so nothing
 *           leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0185 (decision 1), ADR 0453. STA-2955.
 */
import { describe, expect, it } from "@stackra/testing";

import { installPathScript } from "#core/functions/install-path-script.function";

/** One stand-in response: a status and a body. */
type Answer = { readonly status: number; readonly body: unknown };

/** A stand-in for Playwright's `APIRequestContext`, answering from `answers` (404 for anything else). */
function requestOf(answers: Readonly<Record<string, Answer>>, asked: string[]) {
  return {
    get: async (url: string) => {
      asked.push(url);
      const answer = answers[url] ?? { status: 404, body: "" };
      return {
        status: () => answer.status,
        json: async () => answer.body,
        body: async () =>
          Buffer.from(typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body)),
      };
    },
  };
}

/** Runs `script` (its one import replaced by stand-ins) against `answers`; resolves with the URLs it asked for. */
async function run(script: string, answers: Readonly<Record<string, Answer>>): Promise<string[]> {
  const [first, ...rest] = script.split("\n");
  expect(first).toBe('import { test, expect } from "@playwright/test";');
  let scenario: ((fixtures: { request: unknown }) => Promise<void>) | undefined;
  const test = (_title: string, body: typeof scenario) => {
    scenario = body;
  };
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
    ...args: string[]
  ) => (...values: unknown[]) => Promise<void>;
  await new AsyncFunction("test", "expect", rest.join("\n"))(test, expect);
  if (scenario === undefined) throw new Error("the script declared no test");
  const asked: string[] = [];
  await scenario({ request: requestOf(answers, asked) });
  return asked;
}

const REGISTRY = "https://npm.acme.example/";
const TARBALL = "https://npm.acme.example/@acme/cli/-/cli-1.2.3.tgz";
const HEALTHY: Record<string, Answer> = {
  [`${REGISTRY}-/package/@acme/cli/dist-tags`]: { status: 200, body: { latest: "1.2.3" } },
  [`${REGISTRY}@acme/cli/1.2.3`]: {
    status: 200,
    body: { version: "1.2.3", dist: { tarball: TARBALL } },
  },
  [TARBALL]: { status: 200, body: "tarball bytes" },
};

describe("installPathScript", () => {
  it("takes the install path: dist-tag, manifest, tarball", async () => {
    expect(await run(installPathScript("https://npm.acme.example", "@acme/cli"), HEALTHY)).toEqual([
      `${REGISTRY}-/package/@acme/cli/dist-tags`,
      `${REGISTRY}@acme/cli/1.2.3`,
      TARBALL,
    ]);
  });

  it("fails naming the step that does not answer", async () => {
    const script = installPathScript(REGISTRY, "@acme/cli");
    await expect(run(script, { ...HEALTHY, [TARBALL]: { status: 404, body: "" } })).rejects.toThrow(
      TARBALL,
    );
    await expect(
      run(script, { ...HEALTHY, [`${REGISTRY}@acme/cli/1.2.3`]: { status: 503, body: "" } }),
    ).rejects.toThrow("@acme/cli@1.2.3");
    await expect(
      run(script, {
        ...HEALTHY,
        [`${REGISTRY}-/package/@acme/cli/dist-tags`]: { status: 200, body: {} },
      }),
    ).rejects.toThrow("the latest dist-tag");
    await expect(run(script, { ...HEALTHY, [TARBALL]: { status: 200, body: "" } })).rejects.toThrow(
      "tarball bytes",
    );
  });

  it("writes values only as string literals", () => {
    const script = installPathScript(
      'https://npm.acme.example/"); process.exit(1); ("',
      "@acme/cli",
    );
    expect(script).toContain(
      `const registry = ${JSON.stringify('https://npm.acme.example/"); process.exit(1); ("/')};`,
    );
  });
});
