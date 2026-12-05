#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the secrets-decrypt action's one working step (ADR 0525, amendment 2026-12-05): resolves the caller's
 *          `scope` to a vault project, environment and folder through scopes.json, asks GitHub for the job's OIDC
 *          token (audience: the vault's URL), logs in to the self-hosted Infisical with OIDC auth as the identity the
 *          job's GitHub variable names, reads that one folder (secret references expanded, imports included), keeps
 *          only `NAMES` when given, and masks and exports each value into the job's GITHUB_ENV for the steps after it.
 * Boundary: node builtins only (global fetch), no install and no third-party action. Values stay in memory until
 *           they are masked (`::add-mask::`, one line at a time, so a multi-line key is masked whole) and appended to
 *           GITHUB_ENV as `NAME<<delimiter` blocks with a random delimiter, exactly as runway's exportToGithubEnv
 *           did. The GitHub OIDC token and the vault access token are masked before anything else runs. Output is
 *           the scope, the target, the job's OIDC subject, names and a count, never a value. Exit 0 when exported,
 *           1 for any refusal (unknown or retired scope, no identity, login refused, a missing name), with a fixed,
 *           value-free annotation.
 * Inputs (environment): SCOPE, NAMES (comma-separated, optional), IDENTITY_ID (falls back to INFISICAL_IDENTITY_ID),
 *           PR_IDENTITY_ID (falls back to INFISICAL_PR_IDENTITY_ID; used only when the OIDC subject is a pull
 *           request's), BRANCH_IDENTITY_ID (falls back to INFISICAL_BRANCH_IDENTITY_ID; used only when the subject
 *           is a branch other than main, `…:ref:refs/heads/<branch>`), VAULT_URL (falls back to scopes.json
 *           `domain`), and the runner's GITHUB_ENV, ACTIONS_ID_TOKEN_REQUEST_URL and ACTIONS_ID_TOKEN_REQUEST_TOKEN
 *           (present when the job grants `id-token: write`). HTTPS_PROXY is honoured through NODE_USE_ENV_PROXY,
 *           which the action sets (node >= 24.5 reads it; older nodes connect directly).
 * Runtime: node >= 20 (GitHub-hosted runners ship it; the action falls back to mise for the repository's pin)
 * Governing contract: ADR 0525 amendment 2026-12-05; ADR 0512 (one project per reader); ADR 0257 (nobody reads a
 *                     value); ADR 0019 (no unpinned third-party code in CI); STA-3262.
 */
import { randomUUID } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

/** A secret name: SCREAMING_SNAKE, as exportToGithubEnv required. */
const NAME = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

/** How long one HTTP call may take before it counts as failed. */
const TIMEOUT_MS = 30_000;

/** Attempts per HTTP call; only a network error, 429 or 5xx is tried again, never a 4xx refusal. */
const ATTEMPTS = 3;

/** The wait before a retry, times the attempt number. */
const BACKOFF_MS = 2000;

/** Prints a runner error annotation and stops; `message` is always value-free. */
function fail(message) {
  process.stdout.write(`::error title=secrets-decrypt::${message}\n`);
  process.exit(1);
}

/**
 * Escapes a workflow-command value exactly as `@actions/core` does (`escapeData`): `%` first, then CR and LF, so
 * the runner reads the value back whole and a `%0A` inside a secret is not taken for a newline.
 *
 * @example
 * escapeData("50%\nx"); // "50%25%0Ax"
 */
function escapeData(value) {
  return String(value).replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

/**
 * Masks one value in the runner log: each non-blank line on its own (a log line never spans two) and the whole
 * value, every one escaped, so a multi-line key or a value holding `%` is masked as it is printed.
 */
function mask(value) {
  const text = String(value);
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  for (const line of lines) process.stdout.write(`::add-mask::${escapeData(line)}\n`);
  if (lines.length > 1 && text.trim() !== "")
    process.stdout.write(`::add-mask::${escapeData(text)}\n`);
}

/** The scope table beside this file (scopes.json), shared with the owner's SOPS import script. */
function loadTable() {
  const file = join(dirname(fileURLToPath(import.meta.url)), "scopes.json");
  return JSON.parse(readFileSync(file, "utf8"));
}

/**
 * Resolves a scope to `{ project, environment, path }`, or refuses it.
 *
 * @example
 * resolveScope(table, "ci/build/turbo"); // { project: "ci-build", environment: "prod", path: "/ci/turbo" }
 * resolveScope(table, "products/figentra/production"); // { project: "figentra-prod", environment: "prod", path: "/runtime" }
 */
function resolveScope(table, scope) {
  const exact = table.scopes[scope];
  if (exact !== undefined) return { ...exact };
  // Retired prefixes are checked before the products pattern, so a deleted product names its reason.
  // A prefix ending in "/" covers only what is below it; one without covers itself and what is below it.
  const retired = table.retired.find(({ prefix }) =>
    prefix.endsWith("/")
      ? scope.startsWith(prefix)
      : scope === prefix || scope.startsWith(`${prefix}/`),
  );
  if (retired !== undefined) return { retired: retired.reason };
  const match = /^products\/([a-z0-9-]+)\/([a-z]+)(?:\/([a-z0-9-]+))?$/.exec(scope);
  if (match !== null) {
    const [, product, env, folder] = match;
    const environment = table.products.environments[env];
    if (table.products.allowed.includes(product) && environment !== undefined) {
      return {
        project: `${product}${environment.suffix}`,
        environment: environment.environment,
        path: folder === undefined ? table.products.path : `${table.products.path}/${folder}`,
      };
    }
  }
  return undefined;
}

/** fetch with a timeout and a short retry for transient failures; answers the last Response. */
async function call(url, init, what) {
  let last;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      last = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (last.status !== 429 && last.status < 500) return last;
    } catch {
      last = undefined;
    }
    if (attempt < ATTEMPTS) await sleep(attempt * BACKOFF_MS);
  }
  if (last === undefined) fail(`${what}: no answer after ${ATTEMPTS} attempts`);
  return last;
}

/** The refusal message Infisical sends (its JSON `message`), trimmed; never holds a value. */
async function reason(response) {
  try {
    const body = await response.json();
    return String(body.message ?? body.error ?? "").slice(0, 200);
  } catch {
    return "";
  }
}

/** The `sub` claim of a JWT, decoded without verification: only to choose the identity and to print it. */
function subjectOf(jwt) {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.sub === "string" ? payload.sub : "";
  } catch {
    return "";
  }
}

/**
 * Chooses the identity id for a token subject: `…:pull_request` uses the PR identity, `…:ref:refs/heads/<branch>`
 * other than main the branch identity, each only when given; anything else, and a missing PR or branch identity,
 * the main identity (whose subject then does not match a PR or branch token, so the login is refused).
 *
 * @example
 * chooseIdentity("repo:o@1/r@2:pull_request", { PR_IDENTITY_ID: "p", IDENTITY_ID: "m" }); // { identityId: "p", … }
 */
function chooseIdentity(subject, env) {
  const pick = (input, fallback) => (env[input] || env[fallback] || "").trim();
  const pr = pick("PR_IDENTITY_ID", "INFISICAL_PR_IDENTITY_ID");
  const branch = pick("BRANCH_IDENTITY_ID", "INFISICAL_BRANCH_IDENTITY_ID");
  const fallback = pick("IDENTITY_ID", "INFISICAL_IDENTITY_ID");
  if (subject.endsWith(":pull_request") && pr !== "")
    return { identityId: pr, source: "pr-identity-id" };
  const onBranch =
    /:ref:refs\/heads\/.+$/.test(subject) && !subject.endsWith(":ref:refs/heads/main");
  if (onBranch && branch !== "") return { identityId: branch, source: "branch-identity-id" };
  return { identityId: fallback, source: "identity-id" };
}

async function main() {
  const env = process.env;
  const scope = (env.SCOPE ?? "").trim();
  if (scope === "") fail("no scope");
  const envFile = env.GITHUB_ENV;
  if (envFile === undefined || envFile === "")
    fail("no GITHUB_ENV: this action only writes into a job's environment");

  const table = loadTable();
  const target = resolveScope(table, scope);
  if (target === undefined)
    fail(`unknown scope ${scope}: add it to .github/actions/secrets-decrypt/scopes.json`);
  if (target.retired !== undefined) fail(`retired scope ${scope}: ${target.retired}`);
  if (target.ci === false) fail(`scope ${scope} is not readable from CI (no CI identity holds it)`);

  const vault = (env.VAULT_URL || table.domain).replace(/\/+$/, "");
  const requestUrl = env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!requestUrl || !requestToken)
    fail("no GitHub OIDC token: the job needs `permissions: id-token: write`");

  // 1. The job's GitHub OIDC token, audience = the vault's URL (each identity's boundAudiences).
  const tokenUrl = `${requestUrl}${requestUrl.includes("?") ? "&" : "?"}audience=${encodeURIComponent(vault)}`;
  const tokenResponse = await call(
    tokenUrl,
    { headers: { authorization: `bearer ${requestToken}` } },
    "GitHub OIDC",
  );
  if (!tokenResponse.ok) fail(`GitHub OIDC token refused (HTTP ${tokenResponse.status})`);
  const jwt = (await tokenResponse.json()).value;
  if (typeof jwt !== "string" || jwt === "") fail("GitHub OIDC answered no token");
  mask(jwt);

  // 2. Which identity, by the token's subject: a pull request's uses the PR identity and a branch other than main
  //    the branch identity (both read ci-build only), when given; everything else (main, any environment) uses
  //    the identity of the job's environment, or the repository's main identity for a job without one.
  const subject = subjectOf(jwt);
  const { identityId, source } = chooseIdentity(subject, env);
  if (identityId === "") {
    fail(
      `no vault identity for subject ${subject || "(unknown)"}: pass identity-id: \${{ vars.INFISICAL_IDENTITY_ID }}` +
        " and set that variable on the job's environment (or the repository)",
    );
  }
  process.stdout.write(
    `secrets-decrypt: ${scope} -> ${target.project}/${target.environment}${target.path}\n`,
  );
  process.stdout.write(`secrets-decrypt: subject ${subject}, identity from ${source}\n`);

  // 3. OIDC login: the identity's boundSubject, boundAudiences and boundIssuer decide; nothing else is sent.
  const login = await call(
    `${vault}/api/v1/auth/oidc-auth/login`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identityId, jwt }),
    },
    "vault login",
  );
  if (!login.ok)
    fail(
      `vault login refused for subject ${subject} (HTTP ${login.status}) ${await reason(login)}`,
    );
  const accessToken = (await login.json()).accessToken;
  if (typeof accessToken !== "string" || accessToken === "")
    fail("vault login answered no access token");
  mask(accessToken);

  // 4. One folder, references expanded and imports included; the project is named by slug (no ids in git).
  // TODO(STA-3262): move to GET /api/v4/secrets once the vault's version is confirmed to serve it; v3 raw is
  // what v0.167.23 documents and what the import script writes through.
  const query = new URLSearchParams({
    workspaceSlug: target.project,
    environment: target.environment,
    secretPath: target.path,
    expandSecretReferences: "true",
    include_imports: "true",
    recursive: "false",
  });
  const read = await call(
    `${vault}/api/v3/secrets/raw?${query}`,
    { headers: { authorization: `Bearer ${accessToken}` } },
    "vault read",
  );
  if (!read.ok) {
    fail(
      `vault read of ${target.project}/${target.environment}${target.path} refused (HTTP ${read.status}) ${await reason(read)}`,
    );
  }
  const body = await read.json();

  // Imported values first, then the folder's own, so a folder's own value wins over an import of the same name.
  const values = new Map();
  for (const imported of body.imports ?? []) {
    for (const secret of imported.secrets ?? [])
      values.set(secret.secretKey, secret.secretValue ?? "");
  }
  for (const secret of body.secrets ?? []) values.set(secret.secretKey, secret.secretValue ?? "");
  // Mask every value read, even one not exported, before anything else is printed.
  for (const value of values.values()) mask(value);

  const wanted = (env.NAMES ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
  const names = wanted.length > 0 ? [...new Set(wanted)] : [...values.keys()];
  const missing = names.filter((name) => !values.has(name));
  if (missing.length > 0)
    fail(
      `not in ${target.project}/${target.environment}${target.path}: ${missing.toSorted().join(", ")}`,
    );
  if (names.length === 0)
    fail(`${target.project}/${target.environment}${target.path} holds no secret`);

  // 5. Export, exactly as runway's exportToGithubEnv: SCREAMING_SNAKE names, a random delimiter per value. Every
  //    name and value is checked first, so a refusal leaves GITHUB_ENV untouched rather than half written.
  const exported = names.toSorted();
  const bad = exported.filter((name) => !NAME.test(name));
  if (bad.length > 0) fail(`not SCREAMING_SNAKE: ${bad.join(", ")}`);
  const blocks = exported.map((name) => {
    const value = values.get(name);
    const delimiter = `vault_${randomUUID().replaceAll("-", "")}`;
    if (value.includes(delimiter)) fail(`${name}: the value holds the export delimiter`);
    return `${name}<<${delimiter}\n${value}\n${delimiter}\n`;
  });
  appendFileSync(envFile, blocks.join(""));
  process.stdout.write(`secrets-decrypt: exported ${exported.length}: ${exported.join(", ")}\n`);
}

/** The pure parts, for the action's test (one export per file); the script itself exports nothing else. */
export const vaultFetch = { chooseIdentity, escapeData, resolveScope };

// Run only as a script, so a test can import vaultFetch without a job.
if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await main();
}
