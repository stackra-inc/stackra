/**
 * Stackra file contract:
 * Purpose: hold the release and deploy workflows to the Turborepo remote-cache trust split (STA-3969, ADR 0026
 *          amendment 2026-12-09). Pull requests read vault ci-build, so ci/build/turbo is the pull-request cache
 *          identity (namespace `pr` on the cache Worker). A release or deploy build must never read an artifact a pull
 *          request could have written, so in `release.yml`, `deploy-*.yml` and the Runway provider workflows
 *          (`runway-npm.yml`, `runway-cloudflare-workers.yml`, `runway-image.yml`, `runway-store.yml`):
 *          1. no step signs in as the pull-request or branch identity (`pr-identity-id`, `branch-identity-id`);
 *          2. a job that decrypts ci/build/turbo sets job-level `TURBO_CACHE` with no `remote` source, and none of
 *             its `run:` scripts turns the remote cache back on (`--cache=…remote…`, `--remote-only`,
 *             `TURBO_REMOTE_ONLY`, `TURBO_CACHE=…remote…`);
 *          3. the release builds that do use a remote cache read it from ci/production/turbo only.
 *          It also checks that the trusted scope maps to vault ci-production, which the pull-request and branch
 *          identities cannot read, and that the Worker's migration token is never in the `trusted` namespace.
 * Boundary: reads the workflow files, the secrets-decrypt tables and workers/turbo-cache/wrangler.jsonc; parses YAML
 *           with the `yaml` package; no network, never writes.
 * Runtime: node
 * Governing contract: ADR 0026 (amendment 2026-12-09); ADR 0525 (vault identities); ADR 0019; STA-3969.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = new URL("../../../", import.meta.url);
const WORKFLOWS = new URL(".github/workflows/", ROOT);
const ACTION = new URL(".github/actions/secrets-decrypt/", ROOT);

/** The pull-request cache identity: the vault folder pull requests and other branches can read. */
const PR_SCOPE = "ci/build/turbo";
/** The trusted cache identity: a vault folder only the protected release environments read. */
const TRUSTED_SCOPE = "ci/production/turbo";

/** The release and deploy workflows this guard holds. */
const GUARDED = readdirSync(fileURLToPath(WORKFLOWS))
  .filter(
    (name) =>
      name === "release.yml" ||
      /^deploy-[a-z0-9-]+\.yml$/.test(name) ||
      [
        "runway-npm.yml",
        "runway-cloudflare-workers.yml",
        "runway-image.yml",
        "runway-store.yml",
      ].includes(name),
  )
  .sort();

/** A workflow parsed. */
const workflow = (name) => parse(readFileSync(new URL(name, WORKFLOWS), "utf8"));

/** Every `[jobName, job]` of a parsed workflow. */
const jobsOf = (parsed) => Object.entries(parsed?.jobs ?? {});

/** Whether a turbo cache value (`--cache` flag or `TURBO_CACHE`) names a remote source. */
const namesRemote = (value) => /remote/i.test(String(value));

/** The turbo settings in a `run:` script that would turn the remote cache back on. */
const REMOTE_IN_SCRIPT = [
  /--cache[= ]\S*remote/i,
  /--remote-only/,
  /TURBO_REMOTE_ONLY/,
  /TURBO_CACHE=\S*remote/i,
];

test("the guarded set is the release and deploy workflows", () => {
  assert.ok(GUARDED.includes("release.yml"));
  assert.ok(GUARDED.includes("deploy-turbo-cache.yml"));
  assert.ok(GUARDED.includes("runway-npm.yml"));
  assert.ok(GUARDED.includes("runway-cloudflare-workers.yml"));
  assert.ok(GUARDED.includes("runway-image.yml"));
});

for (const name of GUARDED) {
  test(`${name}: never signs in as the pull-request or branch identity`, () => {
    for (const [jobName, job] of jobsOf(workflow(name)))
      for (const step of job.steps ?? []) {
        const inputs = step.with ?? {};
        assert.equal(
          inputs["pr-identity-id"],
          undefined,
          `${name} ${jobName} "${step.name}" passes pr-identity-id: a release or deploy job never reads as a pull request`,
        );
        assert.equal(
          inputs["branch-identity-id"],
          undefined,
          `${name} ${jobName} "${step.name}" passes branch-identity-id`,
        );
      }
  });

  test(`${name}: a job holding the pull-request cache identity never uses the remote cache`, () => {
    for (const [jobName, job] of jobsOf(workflow(name))) {
      const steps = job.steps ?? [];
      const holdsPrScope = steps.some((step) => step.with?.scope === PR_SCOPE);
      if (!holdsPrScope) continue;
      const cache = job.env?.TURBO_CACHE;
      assert.ok(
        typeof cache === "string" && cache !== "" && !namesRemote(cache),
        `${name} ${jobName} decrypts ${PR_SCOPE} (the pull-request cache identity) and must set job env TURBO_CACHE ` +
          `to a local-only value (local:rw); got ${JSON.stringify(cache)}`,
      );
      for (const step of steps) {
        assert.ok(
          !namesRemote(step.env?.TURBO_CACHE ?? ""),
          `${name} ${jobName} "${step.name}" sets TURBO_CACHE back to a remote source`,
        );
        for (const pattern of REMOTE_IN_SCRIPT)
          assert.doesNotMatch(
            String(step.run ?? ""),
            pattern,
            `${name} ${jobName} "${step.name}" turns the remote cache on in a job that holds ${PR_SCOPE}`,
          );
      }
    }
  });
}

/** The turbo scopes one job decrypts. */
const turboScopesOf = (name, jobName) =>
  (workflow(name).jobs?.[jobName]?.steps ?? [])
    .map((step) => step.with?.scope)
    .filter((scope) => typeof scope === "string" && scope.includes("turbo"));

test("the release builds read the remote cache from the trusted scope only", () => {
  assert.deepEqual(turboScopesOf("release.yml", "prerelease"), [TRUSTED_SCOPE]);
  assert.deepEqual(turboScopesOf("runway-npm.yml", "release"), [TRUSTED_SCOPE]);
});

test("the trusted scope is a ci-production folder the pull-request and branch identities cannot read", () => {
  const scopes = JSON.parse(readFileSync(new URL("scopes.json", ACTION), "utf8")).scopes;
  assert.equal(scopes[TRUSTED_SCOPE]?.project, "ci-production");
  assert.notEqual(scopes[TRUSTED_SCOPE]?.project, scopes[PR_SCOPE]?.project);

  const identities = JSON.parse(
    readFileSync(new URL("identities.json", ACTION), "utf8"),
  ).identities;
  const untrusted = identities.filter((identity) =>
    /:pull_request$|:ref:refs\/heads\/\*$/.test(identity.boundSubject ?? ""),
  );
  assert.ok(untrusted.length > 0, "identities.json lists the pull-request and branch identities");
  for (const identity of untrusted)
    assert.ok(
      !identity.projects.some((project) => project.slug === scopes[TRUSTED_SCOPE].project),
      `${identity.name} (${identity.boundSubject}) must not read ${scopes[TRUSTED_SCOPE].project}`,
    );
});

test("the cache Worker's migration token never lives in the trusted namespace", () => {
  const wrangler = readFileSync(new URL("workers/turbo-cache/wrangler.jsonc", ROOT), "utf8");
  const legacy = /"TURBO_CACHE_LEGACY_NAMESPACE"\s*:\s*"([^"]*)"/.exec(wrangler)?.[1];
  assert.ok(legacy, "wrangler.jsonc sets TURBO_CACHE_LEGACY_NAMESPACE");
  assert.notEqual(legacy, "trusted");
  const tokens = JSON.parse(
    /"TURBO_CACHE_TOKENS"\s*:\s*("(?:[^"\\]|\\.)*")/.exec(wrangler)?.[1] ?? '""',
  );
  assert.equal(typeof tokens, "string", "wrangler.jsonc sets TURBO_CACHE_TOKENS");
  assert.ok(Array.isArray(JSON.parse(tokens)), "TURBO_CACHE_TOKENS is a JSON array");
});
