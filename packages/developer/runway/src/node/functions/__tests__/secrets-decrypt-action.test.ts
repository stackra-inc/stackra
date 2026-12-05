/**
 * Stackra file contract:
 * Purpose: tests of the shared `secrets-decrypt` action (ADR 0525, amendment 2026-12-05): the action's own bash, read
 *          from `.github/actions/secrets-decrypt/action.yml`, runs against a fake GitHub OIDC endpoint and a fake
 *          Infisical (a local HTTP server in this process) and must log in with the right identity (the PR identity
 *          only for a pull request's subject), read the folder scopes.json maps the scope to, export masked values
 *          into GITHUB_ENV, and refuse an unknown, retired or agents scope before any HTTP call. `resolveScope` is
 *          checked against the table directly. These tests sit in runway's suite because the action has no package
 *          of its own; runway's exportToGithubEnv is the format the action keeps.
 * Boundary: test only; no network beyond 127.0.0.1, no install. The fake secret value never appears outside the
 *           GITHUB_ENV file and the mask line.
 * Runtime: node (vitest), bash
 * Governing contract: ADR 0525 amendment 2026-12-05; ADR 0022 (test placement); STA-3262.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

/** The repository root of this checkout. */
const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../../../../../..");

/** The action under test. */
const ACTION = join(ROOT, ".github/actions/secrets-decrypt");

/** The fake value the vault folder holds. */
const VALUE = "s3cr3t-value-3262";

/** What the fake vault saw, per run. */
interface Seen {
  logins: { identityId: string; jwt: string }[];
  reads: URLSearchParams[];
  audiences: string[];
}

let server: ReturnType<typeof createServer>;
let base = "";
let seen: Seen = { logins: [], reads: [], audiences: [] };
/** The subject the fake GitHub OIDC endpoint puts in its token. */
let subject = "repo:stackra-inc/stackra:ref:refs/heads/main";
/** When true, the fake vault refuses every login. */
let refuseLogin = false;

/** One base64url JSON part of a JWT. */
function jwtPart(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** A JWT-shaped token whose payload carries `sub`; the signature is not checked by the action. */
function fakeJwt(sub: string): string {
  return `${jwtPart({ alg: "RS256" })}.${jwtPart({ sub, aud: "x" })}.sig`;
}

/** Reads a request body as text. */
async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** The fake GitHub OIDC endpoint and the fake Infisical API. */
async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", base);
  const json = (status: number, body: object) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.pathname === "/token") {
    seen.audiences.push(url.searchParams.get("audience") ?? "");
    return json(200, { value: fakeJwt(subject) });
  }
  if (url.pathname === "/api/v1/auth/oidc-auth/login" && request.method === "POST") {
    const body = JSON.parse(await bodyOf(request)) as { identityId: string; jwt: string };
    seen.logins.push(body);
    if (refuseLogin) return json(403, { message: "Access denied: OIDC subject not allowed." });
    return json(200, { accessToken: "vault-access-token-3262", tokenType: "Bearer" });
  }
  if (url.pathname === "/api/v3/secrets/raw" && request.method === "GET") {
    seen.reads.push(url.searchParams);
    return json(200, {
      secrets: [{ secretKey: "STACKRA_REGISTRY_TOKEN", secretValue: VALUE }],
      imports: [
        {
          secretPath: "/ci",
          secrets: [{ secretKey: "IMPORTED_NAME", secretValue: "imported-3262" }],
        },
      ],
    });
  }
  return json(404, { message: "not found" });
}

beforeAll(async () => {
  server = createServer((request, response) => void handle(request, response));
  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((done) => {
    server.close(() => done());
  });
});

/** The action's one step: its env and its bash. */
function step(): { env: Record<string, string>; run: string } {
  const action = parse(readFileSync(join(ACTION, "action.yml"), "utf8")) as {
    runs: { steps: { env?: Record<string, string>; run?: string }[] };
  };
  const only = action.runs.steps[0];
  if (only?.run === undefined) throw new Error("action.yml has no run step");
  return { env: only.env ?? {}, run: only.run };
}

/** Runs the action's step in a temporary job against the fake endpoints. */
async function runStep(inputs: Readonly<Record<string, string>>) {
  seen = { logins: [], reads: [], audiences: [] };
  const job = mkdtempSync(join(tmpdir(), "sta-3262-"));
  const envFile = join(job, "github-env");
  writeFileSync(envFile, "");
  const { env, run } = step();
  const all: Record<string, string> = {
    names: "",
    "identity-id": "",
    "pr-identity-id": "",
    "vault-url": base,
    ...inputs,
  };
  const stepEnv: Record<string, string> = {};
  for (const [name, value] of Object.entries(env))
    stepEnv[name] = value.replaceAll(
      /\$\{\{\s*inputs\.([a-z-]+)\s*\}\}/g,
      (_, input: string) => all[input] ?? "",
    );
  const child = spawn("bash", ["-c", run], {
    cwd: job,
    env: {
      PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
      HOME: job,
      GITHUB_ACTION_PATH: ACTION,
      GITHUB_ENV: envFile,
      ACTIONS_ID_TOKEN_REQUEST_URL: `${base}/token?api-version=2.0`,
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "runner-request-token",
      ...stepEnv,
    },
  });
  let output = "";
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString("utf8")));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString("utf8")));
  const status = await new Promise<number | null>((done) => {
    child.on("close", done);
  });
  return { status, output, githubEnv: readFileSync(envFile, "utf8") };
}

describe("secrets-decrypt action against the vault", () => {
  it("logs in as the job's identity, reads the mapped folder and exports masked values", async () => {
    subject = "repo:stackra-inc/stackra:ref:refs/heads/main";
    refuseLogin = false;
    const result = await runStep({
      scope: "ci/build/registry",
      names: "STACKRA_REGISTRY_TOKEN",
      "identity-id": "main-id",
      "pr-identity-id": "pr-id",
    });
    expect(result.status).toBe(0);
    expect(seen.audiences).toEqual([base]);
    expect(seen.logins.map((login) => login.identityId)).toEqual(["main-id"]);
    const read = seen.reads[0];
    expect(read?.get("workspaceSlug")).toBe("ci-build");
    expect(read?.get("environment")).toBe("prod");
    expect(read?.get("secretPath")).toBe("/ci/registry");
    expect(read?.get("expandSecretReferences")).toBe("true");
    expect(result.githubEnv).toMatch(
      new RegExp(`^STACKRA_REGISTRY_TOKEN<<(vault_[0-9a-f]{32})\\n${VALUE}\\n\\1\\n$`),
    );
    expect(result.output).toContain(`::add-mask::${VALUE}`);
    expect(result.output).toContain("::add-mask::vault-access-token-3262");
    expect(result.output.replaceAll(`::add-mask::${VALUE}`, "")).not.toContain(VALUE);
    expect(result.output).toContain("exported 1: STACKRA_REGISTRY_TOKEN");
  });

  it("exports the whole folder, imports included, when no names are given", async () => {
    subject = "repo:stackra-inc/stackra:environment:static";
    const result = await runStep({ scope: "ci/build/turbo", "identity-id": "static-id" });
    expect(result.status).toBe(0);
    expect(seen.reads[0]?.get("secretPath")).toBe("/ci/turbo");
    expect(result.output).toContain("exported 2: IMPORTED_NAME, STACKRA_REGISTRY_TOKEN");
  });

  it("uses the PR identity only for a pull request's subject", async () => {
    subject = "repo:stackra-inc/stackra:pull_request";
    const result = await runStep({
      scope: "ci/build",
      names: "STACKRA_REGISTRY_TOKEN",
      "identity-id": "main-id",
      "pr-identity-id": "pr-id",
    });
    expect(result.status).toBe(0);
    expect(seen.logins.map((login) => login.identityId)).toEqual(["pr-id"]);
  });

  it("refuses a name the folder does not hold, exporting nothing", async () => {
    subject = "repo:stackra-inc/stackra:ref:refs/heads/main";
    const result = await runStep({
      scope: "ci/build",
      names: "NOT_THERE",
      "identity-id": "main-id",
    });
    expect(result.status).toBe(1);
    expect(result.output).toContain("not in ci-build/prod/ci: NOT_THERE");
    expect(result.githubEnv).toBe("");
  });

  it("fails a refused login with a value-free message", async () => {
    refuseLogin = true;
    const result = await runStep({ scope: "ci/production/release", "identity-id": "main-id" });
    refuseLogin = false;
    expect(result.status).toBe(1);
    expect(result.output).toContain(
      "vault login refused for subject repo:stackra-inc/stackra:ref:refs/heads/main",
    );
    expect(seen.reads).toHaveLength(0);
    expect(result.githubEnv).toBe("");
  });

  it("fails without an identity, naming the variable to set", async () => {
    const result = await runStep({ scope: "ci/build" });
    expect(result.status).toBe(1);
    expect(result.output).toContain("vars.INFISICAL_IDENTITY_ID");
    expect(seen.logins).toHaveLength(0);
  });

  it("refuses unknown, retired and agents scopes before any HTTP call", async () => {
    for (const [scope, message] of [
      ["ci/nowhere", "unknown scope ci/nowhere"],
      ["ci/flow/gate", "retired scope ci/flow/gate"],
      ["products/os/dev", "retired scope products/os/dev"],
      ["agents", "not readable from CI"],
    ] as const) {
      const result = await runStep({ scope, "identity-id": "main-id" });
      expect(result.status).toBe(1);
      expect(result.output).toContain(message);
      expect(seen.audiences).toHaveLength(0);
    }
  });
});

describe("resolveScope", () => {
  it("maps every kind of scope through scopes.json", async () => {
    const module = (await import(pathToFileURL(join(ACTION, "fetch-from-vault.mjs")).href)) as {
      resolveScope: (table: unknown, scope: string) => Record<string, string> | undefined;
    };
    const table = JSON.parse(readFileSync(join(ACTION, "scopes.json"), "utf8")) as unknown;
    expect(module.resolveScope(table, "ci/deploy/release")).toEqual({
      project: "ci-deploy",
      environment: "prod",
      path: "/ci/release",
    });
    expect(module.resolveScope(table, "products/stackra/staging")).toEqual({
      project: "stackra",
      environment: "staging",
      path: "/runtime",
    });
    expect(module.resolveScope(table, "products/figentra/production/gateway")).toEqual({
      project: "figentra-prod",
      environment: "prod",
      path: "/runtime/gateway",
    });
    expect(module.resolveScope(table, "ci/deploy/encore/pay")).toEqual({
      retired: "per-product Encore keys of deleted vault projects",
    });
    expect(module.resolveScope(table, "products/unknown/dev")).toBeUndefined();
  });
});
