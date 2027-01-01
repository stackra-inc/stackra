#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the nightly GitHub settings-drift check (STA-3988, the guard for STA-3970, STA-3972, STA-3973 and
 *   STA-3974). It reads, through the GitHub REST API, the live settings of every repository named in
 *   `.github/actions/secrets-decrypt/identities.json` and of the organisations that own them, compares them with
 *   the policy in `.github/settings-drift.json`, and exits 1 with one clear report line per finding. The four
 *   checks, each one a finding code:
 *     - `env-not-main-only`    an environment whose vault identity reads ci-production does not admit only the
 *                              branch `main` (no custom branch policy, a protected-branches policy, a tag policy,
 *                              or any other branch pattern). STA-3970 (the template's production environment read
 *                              ci-production with no branch policy at all).
 *     - `ci-production-no-env` a vault identity reads ci-production without being bound to a GitHub environment, so
 *                              no environment protection can gate it.
 *     - `org-2fa-off`          an organisation that owns a listed repository does not require two-factor
 *                              authentication. STA-3974.
 *     - `admin-drift`          the organisation owners, a repository's direct admin collaborators, or its teams
 *                              with admin permission differ from the allow-list, in either direction (an extra
 *                              admin, or a listed admin that is gone). STA-3974.
 *     - `tag-no-ruleset`       a tag pattern an environment admits (a `type: tag` deployment policy) on a
 *                              production-class environment (one whose identity reads ci-production or ci-deploy)
 *                              has no active tag ruleset that covers the pattern and carries every rule the policy
 *                              lists (default creation, update, deletion). STA-3973 (`schemas@*`).
 *   A setting this job cannot read is a finding too (`unreadable`), never a silent pass: a token that lost a right,
 *   or a plan that offers no rulesets, must show.
 * Inputs: `GITHUB_DRIFT_TOKEN` in the environment (a read-only token, see Secrets), `--identities <file>` and
 *   `--policy <file>` (defaults: the two files above), `--api <url>` (default https://api.github.com), `--summary
 *   <file>` (default `$GITHUB_STEP_SUMMARY`, the markdown report is appended there).
 * Boundary: only GET requests, to the API host named by `--api`; writes nothing but the optional markdown summary.
 *   Pure checks are exported (`checkEnvironments`, `checkOrg`, `checkAdmins`, `checkTagRulesets`, `evaluate`) and take
 *   an `api(path)` function, so the tests run them against canned answers with no network.
 * Runtime: node (plain ESM, no dependency, runs before `pnpm install`)
 * Governing contract: ADR 0525 (the vault identities, one per repository and environment); ADR 0512 (one project per
 *   reader); ADR 0019; STA-3988 under STA-3929; audit security-soc2-audit-2026-12-09 (SEC-01, SEC-03 to SEC-05).
 * Secrets: `GITHUB_DRIFT_TOKEN` is read from the environment, injected by the workflow from the vault scope
 *   ci/build/settings-drift. It needs only read rights: organisation "Administration: read" and "Members: read",
 *   repository "Administration: read" and "Environments: read" (a fine-grained token or a GitHub App installation).
 *   It is never printed; error messages carry the path and the HTTP status, not a header.
 * Exit: 0 no drift, 1 drift or an unreadable setting, 2 usage (an unreadable input file, a missing token).
 */
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The repository root: the defaults below are relative to it, so the script runs from any folder. */
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
/** Every vault machine identity CI needs (ADR 0525), the list of repositories to read. */
export const IDENTITIES_PATH = `${ROOT}.github/actions/secrets-decrypt/identities.json`;
/** The owner's policy: the admin allow-list and the tag-ruleset rules. */
export const POLICY_PATH = `${ROOT}.github/settings-drift.json`;
/** The vault project that holds production CI secrets; an identity reading it must be main-only (STA-3970). */
export const PRODUCTION_PROJECT = "ci-production";
/** Projects that make an environment production-class: a tag admitted to one needs a tag ruleset (STA-3973). */
export const PRODUCTION_CLASS_PROJECTS = ["ci-production", "ci-deploy"];
/** The tag-ruleset rules required when the policy does not say (a ruleset restricting who creates the tag, and
 * making it immutable once created). */
export const DEFAULT_TAG_RULES = ["creation", "update", "deletion"];

/**
 * One finding.
 * @typedef {{ code: string, subject: string, message: string }} Finding
 */

/** A finding, with the code, the thing it is about (a repository, an environment or an organisation) and a message. */
export const finding = (code, subject, message) => ({ code, subject, message });

/** An error carrying the HTTP status of a refused or failed API call. */
export class ApiError extends Error {
  /**
   * @param {string} path the API path that failed
   * @param {number} status the HTTP status
   * @param {string} detail GitHub's message, when it sent one
   */
  constructor(path, status, detail = "") {
    super(`GET ${path} answered ${status}${detail ? `: ${detail}` : ""}`);
    this.name = "ApiError";
    this.path = path;
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Build the `api(path)` function the checks use: a GET with the token, following `Link: rel="next"` pages and
 * concatenating array answers (and the `branch_policies` of a wrapped policy list); any other object is returned as it is. Throws an ApiError on a non-2xx status.
 * @param {{ token: string, base?: string, fetchImpl?: typeof fetch }} options
 * @returns {(path: string) => Promise<any>}
 */
export const createApi = ({ token, base = "https://api.github.com", fetchImpl = fetch }) => {
  const headers = {
    accept: "application/vnd.github+json",
    authorization: `Bearer ${token}`,
    "x-github-api-version": "2022-11-28",
    "user-agent": "stackra-settings-drift",
  };
  return async (path) => {
    let url = `${base}${path}${path.includes("?") ? "&" : "?"}per_page=100`;
    // The pages collected so far: an array, or a wrapped policy list.
    let collected = null;
    // A bounded loop: 50 pages of 100 is far beyond any list this job reads.
    for (let page = 0; page < 50 && url; page += 1) {
      const response = await fetchImpl(url, { headers });
      if (!response.ok) {
        let detail = "";
        try {
          detail = String((await response.json()).message ?? "");
        } catch {
          // No JSON body: the status alone is the answer.
        }
        throw new ApiError(path, response.status, detail);
      }
      const body = await response.json();
      if (Array.isArray(body)) {
        collected = [...(collected ?? []), ...body];
      } else if (Array.isArray(body.branch_policies)) {
        // The deployment policies come wrapped: `{ total_count, branch_policies: [...] }`.
        collected = {
          ...body,
          branch_policies: [...(collected?.branch_policies ?? []), ...body.branch_policies],
        };
      } else {
        // A single object (an organisation, an environment) has no next page.
        return body;
      }
      const next = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("link") ?? "");
      url = next ? next[1] : "";
    }
    return collected;
  };
};

/** The API's answer for `path`, or an `unreadable` finding on `findings` and undefined. */
const read = async (api, path, subject, what, findings) => {
  try {
    return await api(path);
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    findings.push(
      finding(
        "unreadable",
        subject,
        `cannot read ${what} (${error instanceof Error ? error.message : String(error)})` +
          (status === 403 || status === 404
            ? "; the drift token needs the read rights listed in tools/scripts/settings-drift.mjs"
            : ""),
      ),
    );
    return undefined;
  }
};

/**
 * The (repository, environment) pairs the identities file binds a vault identity to, with the projects each reads.
 * @param {{ identities: Array<any> }} file the parsed identities.json
 * @returns {{ repositories: string[], environments: Array<{ repository: string, environment: string, projects: string[], identity: string }>, repositoryLevelProduction: Array<{ repository: string, identity: string }> }}
 */
export const listTargets = (file) => {
  const repositories = new Set();
  const environments = [];
  const repositoryLevelProduction = [];
  for (const identity of file.identities) {
    repositories.add(identity.repository);
    const projects = identity.projects.map((project) => project.slug);
    const level = identity.githubVariable?.level;
    const environment = identity.githubVariable?.environment;
    if (level === "environment" && typeof environment === "string") {
      environments.push({
        repository: identity.repository,
        environment,
        projects,
        identity: identity.name,
      });
    } else if (projects.includes(PRODUCTION_PROJECT)) {
      repositoryLevelProduction.push({ repository: identity.repository, identity: identity.name });
    }
  }
  return { repositories: [...repositories].toSorted(), environments, repositoryLevelProduction };
};

/**
 * Check 1: every environment whose vault identity reads ci-production admits only the branch `main`; and no
 * identity reads ci-production without an environment.
 * @returns {Promise<Finding[]>}
 */
export const checkEnvironments = async (api, targets) => {
  const findings = [];
  for (const { repository, identity } of targets.repositoryLevelProduction) {
    findings.push(
      finding(
        "ci-production-no-env",
        repository,
        `vault identity ${identity} reads ${PRODUCTION_PROJECT} but is not bound to a GitHub environment, so no ` +
          "environment protection can gate it",
      ),
    );
  }
  for (const target of targets.environments) {
    if (!target.projects.includes(PRODUCTION_PROJECT)) continue;
    const subject = `${target.repository} environment ${target.environment}`;
    const env = await read(
      api,
      `/repos/${target.repository}/environments/${encodeURIComponent(target.environment)}`,
      subject,
      "the environment",
      findings,
    );
    if (env === undefined) continue;
    const reason = `vault identity ${target.identity} reads ${PRODUCTION_PROJECT}`;
    const policy = env.deployment_branch_policy;
    if (policy === null || policy === undefined) {
      findings.push(
        finding(
          "env-not-main-only",
          subject,
          `${reason} and the environment has no deployment branch policy (any branch can use it)`,
        ),
      );
      continue;
    }
    if (policy.protected_branches === true) {
      findings.push(
        finding(
          "env-not-main-only",
          subject,
          `${reason} and the policy admits every protected branch, not only main`,
        ),
      );
      continue;
    }
    const listed = await read(
      api,
      `/repos/${target.repository}/environments/${encodeURIComponent(target.environment)}/deployment-branch-policies`,
      subject,
      "the deployment branch policies",
      findings,
    );
    if (listed === undefined) continue;
    const policies = listed.branch_policies ?? [];
    const admitted = policies.map((entry) => `${entry.type ?? "branch"} ${entry.name}`);
    const onlyMain =
      policies.length === 1 &&
      (policies[0].type ?? "branch") === "branch" &&
      policies[0].name === "main";
    if (!onlyMain) {
      findings.push(
        finding(
          "env-not-main-only",
          subject,
          `${reason} and the environment admits ${admitted.length === 0 ? "nothing named" : admitted.join(", ")}; ` +
            "it must admit only the branch main",
        ),
      );
    }
  }
  return findings;
};

/**
 * Check 2: each organisation that owns a listed repository requires two-factor authentication.
 * @returns {Promise<Finding[]>}
 */
export const checkOrg = async (api, organisation) => {
  const findings = [];
  const org = await read(api, `/orgs/${organisation}`, organisation, "the organisation", findings);
  if (org === undefined) return findings;
  if (org.two_factor_requirement_enabled === true) return findings;
  if (org.two_factor_requirement_enabled === false) {
    findings.push(
      finding(
        "org-2fa-off",
        organisation,
        "the organisation does not require two-factor authentication",
      ),
    );
  } else {
    // GitHub hides the field from a caller that is not an organisation owner: that is not a pass.
    findings.push(
      finding(
        "unreadable",
        organisation,
        "two_factor_requirement_enabled is not visible to the token (it needs organisation Administration: read)",
      ),
    );
  }
  return findings;
};

/** The sorted, de-duplicated logins. */
const names = (list) => [...new Set(list)].toSorted();

/** A drift finding when `actual` and `allowed` differ, naming what is extra and what is missing. */
const diffAdmins = (subject, what, actual, allowed) => {
  const have = names(actual);
  const want = names(allowed);
  const extra = have.filter((name) => !want.includes(name));
  const missing = want.filter((name) => !have.includes(name));
  if (extra.length === 0 && missing.length === 0) return [];
  return [
    finding(
      "admin-drift",
      subject,
      `${what} differ from the allow-list: ` +
        [
          extra.length > 0 ? `not allowed: ${extra.join(", ")}` : "",
          missing.length > 0 ? `listed but absent: ${missing.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("; "),
    ),
  ];
};

/**
 * Check 3: the organisation owners and each repository's direct admin collaborators and admin teams equal the
 * allow-list. An organisation or repository with no entry in the policy has an allow-list of nobody.
 * @returns {Promise<Finding[]>}
 */
export const checkAdmins = async (api, { organisations, repositories }, policy) => {
  const findings = [];
  for (const organisation of organisations) {
    const members = await read(
      api,
      `/orgs/${organisation}/members?role=admin`,
      organisation,
      "the owners",
      findings,
    );
    if (members === undefined) continue;
    const allowed = policy.organisations?.[organisation]?.admins ?? [];
    findings.push(
      ...diffAdmins(
        organisation,
        "the organisation owners",
        members.map((m) => m.login),
        allowed,
      ),
    );
  }
  for (const repository of repositories) {
    const entry = policy.repositories?.[repository] ?? {};
    const collaborators = await read(
      api,
      `/repos/${repository}/collaborators?affiliation=direct&permission=admin`,
      repository,
      "the admin collaborators",
      findings,
    );
    if (collaborators !== undefined) {
      findings.push(
        ...diffAdmins(
          repository,
          "the direct admin collaborators",
          collaborators.map((c) => c.login),
          entry.admins ?? [],
        ),
      );
    }
    const teams = await read(api, `/repos/${repository}/teams`, repository, "the teams", findings);
    if (teams !== undefined) {
      findings.push(
        ...diffAdmins(
          repository,
          "the teams with admin permission",
          teams.filter((team) => team.permission === "admin").map((team) => team.slug),
          entry.adminTeams ?? [],
        ),
      );
    }
  }
  return findings;
};

/** True when a ruleset's ref_name include list covers `refs/tags/<pattern>` (the exact pattern, or every tag). */
const coversTag = (ruleset, pattern) => {
  const include = ruleset.conditions?.ref_name?.include ?? [];
  const exclude = ruleset.conditions?.ref_name?.exclude ?? [];
  const ref = `refs/tags/${pattern}`;
  return include.some((entry) => entry === ref || entry === "~ALL") && !exclude.includes(ref);
};

/**
 * Check 4: every tag pattern a production-class environment admits has an active tag ruleset that covers it and
 * carries the required rules.
 * @returns {Promise<Finding[]>}
 */
export const checkTagRulesets = async (api, targets, policy) => {
  const findings = [];
  const required = policy.tagRulesetRules ?? DEFAULT_TAG_RULES;
  // One rulesets read per repository: the active tag rulesets in full, or null when they could not be read.
  const rulesets = new Map();
  for (const target of targets.environments) {
    if (!target.projects.some((slug) => PRODUCTION_CLASS_PROJECTS.includes(slug))) continue;
    const subject = `${target.repository} environment ${target.environment}`;
    const listed = await read(
      api,
      `/repos/${target.repository}/environments/${encodeURIComponent(target.environment)}/deployment-branch-policies`,
      subject,
      "the deployment branch policies",
      findings,
    );
    if (listed === undefined) continue;
    const tagPatterns = (listed.branch_policies ?? [])
      .filter((entry) => entry.type === "tag")
      .map((entry) => entry.name);
    if (tagPatterns.length === 0) continue;
    if (!rulesets.has(target.repository)) {
      let full = [];
      try {
        const summaries = await api(
          `/repos/${target.repository}/rulesets?includes_parents=false&targets=tag`,
        );
        for (const summary of summaries) {
          if (summary.target !== "tag" || summary.enforcement !== "active") continue;
          // The list answer omits the rules and conditions: read each ruleset.
          full.push(await api(`/repos/${target.repository}/rulesets/${summary.id}`));
        }
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 403 &&
          /upgrade to github pro/i.test(error.detail)
        ) {
          // This plan offers no rulesets on a private repository: there can be none, so every tag pattern is bare.
          full = [];
        } else {
          findings.push(
            finding(
              "unreadable",
              target.repository,
              `cannot read the rulesets (${error instanceof Error ? error.message : String(error)})`,
            ),
          );
          full = null;
        }
      }
      rulesets.set(target.repository, full);
    }
    const found = rulesets.get(target.repository);
    if (found === null || found === undefined) continue;
    for (const pattern of tagPatterns) {
      const covering = found.filter((ruleset) => coversTag(ruleset, pattern));
      const have = new Set(
        covering.flatMap((ruleset) => (ruleset.rules ?? []).map((rule) => rule.type)),
      );
      const lacking = required.filter((type) => !have.has(type));
      if (covering.length === 0) {
        findings.push(
          finding(
            "tag-no-ruleset",
            subject,
            `admits the tag pattern ${pattern} and no active tag ruleset covers refs/tags/${pattern}`,
          ),
        );
      } else if (lacking.length > 0) {
        findings.push(
          finding(
            "tag-no-ruleset",
            subject,
            `admits the tag pattern ${pattern}; its tag ruleset lacks the rule(s) ${lacking.join(", ")}`,
          ),
        );
      }
    }
  }
  return findings;
};

/**
 * Run the four checks.
 * @param {(path: string) => Promise<any>} api
 * @param {{ identities: Array<any> }} identitiesFile the parsed identities.json
 * @param {Record<string, any>} policy the parsed settings-drift.json
 * @returns {Promise<{ findings: Finding[], repositories: string[], organisations: string[] }>}
 */
export const evaluate = async (api, identitiesFile, policy) => {
  const targets = listTargets(identitiesFile);
  const organisations = names(targets.repositories.map((repository) => repository.split("/")[0]));
  const findings = [
    ...(await checkEnvironments(api, targets)),
    ...(await Promise.all(organisations.map((organisation) => checkOrg(api, organisation)))).flat(),
    ...(await checkAdmins(api, { organisations, repositories: targets.repositories }, policy)),
    ...(await checkTagRulesets(api, targets, policy)),
  ];
  return { findings, repositories: targets.repositories, organisations };
};

/** The report as markdown, for the job summary. */
export const markdownReport = ({ findings, repositories, organisations }) => {
  const lines = [
    "## GitHub settings drift",
    "",
    `Read ${repositories.length} repositories (${repositories.join(", ")}) and ${organisations.length} organisations (${organisations.join(", ")}).`,
    "",
  ];
  if (findings.length === 0) return [...lines, "No drift."].join("\n");
  lines.push(
    `**${findings.length} finding(s).**`,
    "",
    "| Code | Subject | Finding |",
    "| --- | --- | --- |",
  );
  for (const item of findings)
    lines.push(`| \`${item.code}\` | ${item.subject} | ${item.message.replaceAll("|", "\\|")} |`);
  return lines.join("\n");
};

/** The value after `flag` in `argv`, or the fallback. */
const option = (argv, flag, fallback) => {
  const at = argv.indexOf(flag);
  return at >= 0 && argv[at + 1] !== undefined ? argv[at + 1] : fallback;
};

/**
 * The entry point: reads the two files and the token, runs the checks, prints one `::error` line per finding (the
 * Actions annotation) and the report, writes the markdown summary, and returns the exit code.
 * @param {string[]} argv
 * @param {{ env?: Record<string, string | undefined>, fetchImpl?: typeof fetch, out?: (line: string) => void }} [io]
 * @returns {Promise<number>}
 */
export const main = async (
  argv,
  { env = process.env, fetchImpl = fetch, out = console.log } = {},
) => {
  let identities;
  let policy;
  try {
    identities = JSON.parse(readFileSync(option(argv, "--identities", IDENTITIES_PATH), "utf8"));
    policy = JSON.parse(readFileSync(option(argv, "--policy", POLICY_PATH), "utf8"));
  } catch (error) {
    out(
      `settings-drift: cannot read an input file: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 2;
  }
  const token = env.GITHUB_DRIFT_TOKEN;
  if (!token) {
    out(
      "settings-drift: GITHUB_DRIFT_TOKEN is not set (the workflow reads it from the vault scope ci/build/settings-drift)",
    );
    return 2;
  }
  const api = createApi({
    token,
    base: option(argv, "--api", "https://api.github.com"),
    fetchImpl,
  });
  const result = await evaluate(api, identities, policy);
  for (const item of result.findings)
    out(`::error title=${item.code}::${item.subject}: ${item.message}`);
  const report = markdownReport(result);
  out(report);
  const summary = option(argv, "--summary", env.GITHUB_STEP_SUMMARY);
  if (summary) appendFileSync(summary, `${report}\n`);
  return result.findings.length === 0 ? 0 : 1;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(await main(process.argv.slice(2)));
}
