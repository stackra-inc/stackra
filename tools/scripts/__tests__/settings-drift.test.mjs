/**
 * Stackra file contract:
 * Purpose: hold `settings-drift.mjs` to its contract (STA-3988): each of the four checks passes on a compliant
 *          setting and produces its finding code on a drifted one, a setting the token cannot read is a finding and
 *          never a pass, the committed identities.json and settings-drift.json agree with each other, and `main`
 *          exits 0, 1 and 2 as documented, against a fake `fetch` (no network).
 * Boundary: no real request; the fake API answers canned bodies keyed by path.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); STA-3988.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ApiError,
  IDENTITIES_PATH,
  POLICY_PATH,
  checkAdmins,
  checkEnvironments,
  checkOrg,
  checkTagRulesets,
  createApi,
  evaluate,
  listTargets,
  main,
} from "../settings-drift.mjs";

/** An identities file with the shapes the script reads. */
const identities = {
  identities: [
    {
      name: "gh-a-main",
      repository: "o/a",
      projects: [{ slug: "ci-build" }],
      githubVariable: { level: "repository", environment: null },
    },
    {
      name: "gh-a-production",
      repository: "o/a",
      projects: [{ slug: "ci-build" }, { slug: "ci-production" }],
      githubVariable: { level: "environment", environment: "production" },
    },
    {
      name: "gh-a-static",
      repository: "o/a",
      projects: [{ slug: "ci-build" }, { slug: "ci-deploy" }],
      githubVariable: { level: "environment", environment: "static" },
    },
    {
      name: "gh-a-dev",
      repository: "o/a",
      projects: [{ slug: "ci-build" }],
      githubVariable: { level: "environment", environment: "dev" },
    },
  ],
};

/** A policy that matches `compliant` below. */
const policy = {
  organisations: { o: { admins: ["owner"] } },
  repositories: { "o/a": { admins: ["owner"], adminTeams: [] } },
  tagRulesetRules: ["creation", "update", "deletion"],
};

/** The full set of answers for a compliant organisation. */
const compliant = () => ({
  "/orgs/o": { two_factor_requirement_enabled: true },
  "/orgs/o/members?role=admin": [{ login: "owner" }],
  "/repos/o/a/collaborators?affiliation=direct&permission=admin": [{ login: "owner" }],
  "/repos/o/a/teams": [{ slug: "devs", permission: "push" }],
  "/repos/o/a/environments/production": {
    deployment_branch_policy: { custom_branch_policies: true, protected_branches: false },
  },
  "/repos/o/a/environments/production/deployment-branch-policies": {
    branch_policies: [{ name: "main", type: "branch" }],
  },
  "/repos/o/a/environments/static/deployment-branch-policies": {
    branch_policies: [{ name: "main", type: "branch" }],
  },
  "/repos/o/a/rulesets?includes_parents=false&targets=tag": [],
});

/** An `api(path)` over canned answers: an Error value is thrown, a missing path is a 404. */
const fakeApi = (answers) => async (path) => {
  if (!(path in answers)) throw new ApiError(path, 404, "Not Found");
  if (answers[path] instanceof Error) throw answers[path];
  return answers[path];
};

const codes = (findings) => findings.map((item) => item.code);

test("listTargets reads environments, repositories and repository-level production readers", () => {
  const targets = listTargets(identities);
  assert.deepEqual(targets.repositories, ["o/a"]);
  assert.deepEqual(
    targets.environments.map((e) => e.environment),
    ["production", "static", "dev"],
  );
  assert.deepEqual(targets.repositoryLevelProduction, []);
  const bad = listTargets({
    identities: [
      {
        name: "x",
        repository: "o/b",
        projects: [{ slug: "ci-production" }],
        githubVariable: { level: "repository" },
      },
    ],
  });
  assert.deepEqual(bad.repositoryLevelProduction, [{ repository: "o/b", identity: "x" }]);
});

test("checkEnvironments passes a main-only production environment and ignores one that reads no ci-production", async () => {
  assert.deepEqual(await checkEnvironments(fakeApi(compliant()), listTargets(identities)), []);
});

test("checkEnvironments flags no policy, protected branches, a tag pattern and a second branch", async () => {
  const targets = listTargets(identities);
  const run = async (patch) => checkEnvironments(fakeApi({ ...compliant(), ...patch }), targets);
  assert.deepEqual(
    codes(await run({ "/repos/o/a/environments/production": { deployment_branch_policy: null } })),
    ["env-not-main-only"],
  );
  assert.deepEqual(
    codes(
      await run({
        "/repos/o/a/environments/production": {
          deployment_branch_policy: { protected_branches: true, custom_branch_policies: false },
        },
      }),
    ),
    ["env-not-main-only"],
  );
  const tag = await run({
    "/repos/o/a/environments/production/deployment-branch-policies": {
      branch_policies: [
        { name: "main", type: "branch" },
        { name: "schemas@*", type: "tag" },
      ],
    },
  });
  assert.deepEqual(codes(tag), ["env-not-main-only"]);
  assert.match(tag[0].message, /tag schemas@\*/);
  assert.deepEqual(
    codes(
      await run({
        "/repos/o/a/environments/production/deployment-branch-policies": {
          branch_policies: [{ name: "release/*", type: "branch" }],
        },
      }),
    ),
    ["env-not-main-only"],
  );
  assert.deepEqual(
    codes(
      await run({
        "/repos/o/a/environments/production/deployment-branch-policies": { branch_policies: [] },
      }),
    ),
    ["env-not-main-only"],
  );
});

test("checkEnvironments flags a ci-production reader with no environment, and an unreadable environment", async () => {
  const targets = listTargets({
    identities: [
      {
        name: "x",
        repository: "o/b",
        projects: [{ slug: "ci-production" }],
        githubVariable: { level: "repository" },
      },
    ],
  });
  assert.deepEqual(codes(await checkEnvironments(fakeApi({}), targets)), ["ci-production-no-env"]);
  const unreadable = await checkEnvironments(fakeApi({}), listTargets(identities));
  assert.deepEqual(codes(unreadable), ["unreadable"]);
  assert.match(unreadable[0].message, /Administration: read|read rights/);
});

test("checkOrg passes 2FA on, flags it off, and does not take a hidden field as a pass", async () => {
  assert.deepEqual(await checkOrg(fakeApi(compliant()), "o"), []);
  assert.deepEqual(
    codes(await checkOrg(fakeApi({ "/orgs/o": { two_factor_requirement_enabled: false } }), "o")),
    ["org-2fa-off"],
  );
  assert.deepEqual(
    codes(await checkOrg(fakeApi({ "/orgs/o": { two_factor_requirement_enabled: null } }), "o")),
    ["unreadable"],
  );
  assert.deepEqual(codes(await checkOrg(fakeApi({}), "o")), ["unreadable"]);
});

test("checkAdmins passes the allow-list and flags an extra admin, a missing one and an admin team", async () => {
  const input = { organisations: ["o"], repositories: ["o/a"] };
  assert.deepEqual(await checkAdmins(fakeApi(compliant()), input, policy), []);
  const extra = await checkAdmins(
    fakeApi({
      ...compliant(),
      "/repos/o/a/collaborators?affiliation=direct&permission=admin": [
        { login: "owner" },
        { login: "agent" },
      ],
    }),
    input,
    policy,
  );
  assert.deepEqual(codes(extra), ["admin-drift"]);
  assert.match(extra[0].message, /not allowed: agent/);
  const missing = await checkAdmins(
    fakeApi({ ...compliant(), "/orgs/o/members?role=admin": [] }),
    input,
    policy,
  );
  assert.match(missing[0].message, /listed but absent: owner/);
  const team = await checkAdmins(
    fakeApi({ ...compliant(), "/repos/o/a/teams": [{ slug: "ops", permission: "admin" }] }),
    input,
    policy,
  );
  assert.match(team[0].message, /not allowed: ops/);
  // A repository with no entry in the policy allows nobody.
  const noEntry = await checkAdmins(fakeApi(compliant()), input, {
    organisations: policy.organisations,
  });
  assert.match(noEntry[0].message, /not allowed: owner/);
});

/** A tag ruleset covering `pattern` with the given rule types. */
const ruleset = (pattern, rules, extra = {}) => ({
  id: 7,
  target: "tag",
  enforcement: "active",
  conditions: { ref_name: { include: [`refs/tags/${pattern}`], exclude: [] } },
  rules: rules.map((type) => ({ type })),
  ...extra,
});

/** Answers for a production environment that admits the tag pattern `schemas@*`. */
const withTag = (
  rulesets,
  summaries = rulesets.map((r) => ({ id: r.id, target: r.target, enforcement: r.enforcement })),
) => ({
  ...compliant(),
  "/repos/o/a/environments/production/deployment-branch-policies": {
    branch_policies: [
      { name: "main", type: "branch" },
      { name: "schemas@*", type: "tag" },
    ],
  },
  "/repos/o/a/rulesets?includes_parents=false&targets=tag": summaries,
  ...Object.fromEntries(rulesets.map((r) => [`/repos/o/a/rulesets/${r.id}`, r])),
});

test("checkTagRulesets passes a covered tag pattern and ignores a repository that admits no tag", async () => {
  const targets = listTargets(identities);
  assert.deepEqual(await checkTagRulesets(fakeApi(compliant()), targets, policy), []);
  const covered = withTag([
    ruleset("schemas@*", ["creation", "update", "deletion", "non_fast_forward"]),
  ]);
  assert.deepEqual(await checkTagRulesets(fakeApi(covered), targets, policy), []);
});

test("checkTagRulesets flags no ruleset, a ruleset for another pattern, a missing rule and a disabled ruleset", async () => {
  const targets = listTargets(identities);
  const none = await checkTagRulesets(fakeApi(withTag([])), targets, policy);
  assert.deepEqual(codes(none), ["tag-no-ruleset"]);
  assert.match(none[0].message, /schemas@\*/);
  assert.deepEqual(
    codes(
      await checkTagRulesets(
        fakeApi(withTag([ruleset("v*", ["creation", "update", "deletion"])])),
        targets,
        policy,
      ),
    ),
    ["tag-no-ruleset"],
  );
  const lacking = await checkTagRulesets(
    fakeApi(withTag([ruleset("schemas@*", ["update", "deletion"])])),
    targets,
    policy,
  );
  assert.match(lacking[0].message, /lacks the rule\(s\) creation/);
  // A disabled ruleset is not read at all, so the pattern stays bare.
  const disabled = ruleset("schemas@*", ["creation", "update", "deletion"], {
    enforcement: "disabled",
  });
  assert.deepEqual(codes(await checkTagRulesets(fakeApi(withTag([disabled])), targets, policy)), [
    "tag-no-ruleset",
  ]);
  // The static environment (ci-deploy) counts as production-class too.
  const staticTag = {
    ...compliant(),
    "/repos/o/a/environments/static/deployment-branch-policies": {
      branch_policies: [{ name: "schemas@*", type: "tag" }],
    },
  };
  assert.deepEqual(codes(await checkTagRulesets(fakeApi(staticTag), targets, policy)), [
    "tag-no-ruleset",
  ]);
});

test("checkTagRulesets treats the no-rulesets plan answer as no ruleset, and any other refusal as unreadable", async () => {
  const targets = listTargets(identities);
  const base = withTag([]);
  const plan = {
    ...base,
    "/repos/o/a/rulesets?includes_parents=false&targets=tag": new ApiError(
      "p",
      403,
      "Upgrade to GitHub Pro or make this repository public to enable this feature.",
    ),
  };
  assert.deepEqual(codes(await checkTagRulesets(fakeApi(plan), targets, policy)), [
    "tag-no-ruleset",
  ]);
  const denied = {
    ...base,
    "/repos/o/a/rulesets?includes_parents=false&targets=tag": new ApiError(
      "p",
      403,
      "Resource not accessible",
    ),
  };
  assert.deepEqual(codes(await checkTagRulesets(fakeApi(denied), targets, policy)), ["unreadable"]);
});

test("evaluate reports no finding for a compliant estate and each drift for a drifted one", async () => {
  assert.deepEqual((await evaluate(fakeApi(compliant()), identities, policy)).findings, []);
  const drifted = {
    ...compliant(),
    "/orgs/o": { two_factor_requirement_enabled: false },
    "/repos/o/a/environments/production": { deployment_branch_policy: null },
    ...withTag([]),
  };
  const { findings } = await evaluate(
    fakeApi({
      ...drifted,
      "/orgs/o": { two_factor_requirement_enabled: false },
      "/repos/o/a/environments/production": { deployment_branch_policy: null },
    }),
    identities,
    policy,
  );
  assert.deepEqual(
    new Set(codes(findings)),
    new Set(["env-not-main-only", "org-2fa-off", "tag-no-ruleset"]),
  );
});

test("createApi follows Link pages, sends the token, and raises ApiError with GitHub's message", async () => {
  const calls = [];
  const pages = {
    "https://api.test/x?per_page=100": {
      body: [{ n: 1 }],
      link: '<https://api.test/x?per_page=100&page=2>; rel="next"',
    },
    "https://api.test/x?per_page=100&page=2": { body: [{ n: 2 }] },
    "https://api.test/policies?per_page=100": {
      body: { total_count: 1, branch_policies: [{ name: "main" }] },
    },
    "https://api.test/env?per_page=100": {
      body: { protection_rules: [], deployment_branch_policy: null },
    },
    "https://api.test/denied?per_page=100": {
      status: 403,
      body: { message: "Resource not accessible" },
    },
  };
  const fetchImpl = async (url, init) => {
    calls.push(init.headers.authorization);
    const page = pages[url];
    return {
      ok: (page.status ?? 200) < 300,
      status: page.status ?? 200,
      headers: { get: (name) => (name === "link" ? (page.link ?? null) : null) },
      json: async () => page.body,
    };
  };
  const api = createApi({ token: "t0k", base: "https://api.test", fetchImpl });
  assert.deepEqual(await api("/x"), [{ n: 1 }, { n: 2 }]);
  assert.deepEqual((await api("/policies")).branch_policies, [{ name: "main" }]);
  assert.deepEqual(await api("/env"), { protection_rules: [], deployment_branch_policy: null });
  await assert.rejects(
    api("/denied"),
    (error) =>
      error instanceof ApiError && error.status === 403 && /not accessible/.test(error.message),
  );
  assert.ok(calls.every((value) => value === "Bearer t0k"));
});

test("the committed policy lists every repository and organisation of identities.json, and the repo's own tags", () => {
  const file = JSON.parse(readFileSync(IDENTITIES_PATH, "utf8"));
  const committed = JSON.parse(readFileSync(POLICY_PATH, "utf8"));
  const targets = listTargets(file);
  for (const repository of targets.repositories) {
    assert.ok(
      committed.repositories[repository],
      `${repository} has no entry in .github/settings-drift.json`,
    );
    assert.ok(
      committed.organisations[repository.split("/")[0]],
      `${repository}'s organisation has no entry`,
    );
  }
  // Every environment that reads ci-production belongs to an environment-level identity.
  assert.deepEqual(targets.repositoryLevelProduction, []);
  assert.deepEqual(committed.tagRulesetRules.toSorted(), ["creation", "deletion", "update"]);
});

/** A `fetch` that answers the canned `answers` by API path (the page size query is ignored). */
const answersToFetch = (answers) => async (url) => {
  const path = url.replace("https://api.github.com", "").replace(/[?&]per_page=100$/, "");
  const found = answers[path];
  return {
    ok: found !== undefined,
    status: found === undefined ? 404 : 200,
    headers: { get: () => null },
    json: async () => found ?? { message: "Not Found" },
  };
};

test("main exits 2 without a token or with an unreadable file, 0 when compliant and 1 on drift", async () => {
  const dir = mkdtempSync(join(tmpdir(), "settings-drift-"));
  try {
    const idFile = join(dir, "identities.json");
    const policyFile = join(dir, "policy.json");
    const summary = join(dir, "summary.md");
    writeFileSync(idFile, JSON.stringify(identities));
    writeFileSync(policyFile, JSON.stringify(policy));
    const lines = [];
    const out = (line) => lines.push(line);
    const args = ["--identities", idFile, "--policy", policyFile, "--summary", summary];
    assert.equal(await main(args, { env: {}, out }), 2);
    assert.equal(
      await main(["--identities", join(dir, "none.json"), "--policy", policyFile], {
        env: { GITHUB_DRIFT_TOKEN: "t" },
        out,
      }),
      2,
    );
    assert.equal(
      await main(args, {
        env: { GITHUB_DRIFT_TOKEN: "t" },
        fetchImpl: answersToFetch(compliant()),
        out,
      }),
      0,
    );
    assert.match(readFileSync(summary, "utf8"), /No drift/);
    const code = await main(args, {
      env: { GITHUB_DRIFT_TOKEN: "t" },
      fetchImpl: answersToFetch({
        ...compliant(),
        "/orgs/o": { two_factor_requirement_enabled: false },
      }),
      out,
    });
    assert.equal(code, 1);
    assert.ok(lines.some((line) => line.startsWith("::error title=org-2fa-off::o:")));
    assert.match(readFileSync(summary, "utf8"), /org-2fa-off/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
