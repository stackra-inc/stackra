/**
 * Stackra file contract:
 * Purpose: unit tests of `InfisicalVaultProvisionerDriver` against a fake vault API (STA-3858): it logs in with the
 *          provisioning identity when set, else the job's; finds a project by slug, then by name; tries each slug until
 *          one is accepted; reads an absent folder as empty; lists secret names without asking for values and drops
 *          any that come back; creates a secret by POST only, answering `exists` when a refused name is in the folder
 *          and throwing without the value otherwise; pipes a stored value to the callback only; adds an identity found
 *          by name, and adds a role to a membership without removing one.
 * Boundary: test only; `fetch` is replaced, no network. The fake values are test strings, never real secrets.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { InfisicalVaultProvisionerDriver } from "#node/drivers/infisical-vault-provisioner.driver";

/** One request the fake vault saw. */
interface Seen {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

/** A route: method and path prefix to a status and body. */
type Route = (request: Seen) => { status: number; body: unknown } | undefined;

/** A driver over a fake vault answering with `routes`, and the requests it saw. */
function driver(routes: Route[], env: Record<string, string> = {}) {
  const seen: Seen[] = [];
  const vault = new InfisicalVaultProvisionerDriver();
  vault.env = {
    INFISICAL_API_URL: "https://vault.example.test/",
    INFISICAL_CLIENT_ID: "job-id",
    INFISICAL_CLIENT_SECRET: "job-secret",
    ...env,
  };
  vault.fetch = (async (input: string | URL, init?: RequestInit) => {
    const request: Seen = {
      method: init?.method ?? "GET",
      url: String(input),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    };
    seen.push(request);
    const login = request.url.endsWith("/api/v1/auth/universal-auth/login")
      ? { status: 200, body: { accessToken: "token" } }
      : undefined;
    const answer =
      login ?? routes.map((route) => route(request)).find((each) => each !== undefined);
    return new Response(JSON.stringify(answer?.body ?? { message: "no route" }), {
      status: answer?.status ?? 500,
    });
  }) as typeof fetch;
  return { vault, seen };
}

/** A route for `method` on a URL containing `part`. */
const on =
  (method: string, part: string, status: number, body: unknown): Route =>
  (request) =>
    request.method === method && request.url.includes(part) ? { status, body } : undefined;

const PROJECT = { id: "p1", name: "billing", slug: "figentra-billing" };

describe(InfisicalVaultProvisionerDriver, () => {
  it("logs in with the provisioning identity when set, else the job's", async () => {
    const projects = on("GET", "/api/v1/projects?", 200, { projects: [] });
    const job = driver([projects]);
    await job.vault.findProject("billing");
    expect(job.seen[0]?.body).toEqual({ clientId: "job-id", clientSecret: "job-secret" });
    const admin = driver([projects], {
      INFISICAL_PROVISION_API_URL: "http://localhost:8080",
      INFISICAL_PROVISION_CLIENT_ID: "admin-id",
      INFISICAL_PROVISION_CLIENT_SECRET: "admin-secret",
    });
    await admin.vault.findProject("billing");
    expect(admin.seen[0]).toMatchObject({
      url: "http://localhost:8080/api/v1/auth/universal-auth/login",
      body: { clientId: "admin-id", clientSecret: "admin-secret" },
    });
  });

  it("finds a project by slug, then by display name", async () => {
    const { vault } = driver([
      on("GET", "/api/v1/projects?", 200, {
        projects: [PROJECT, { id: "p2", name: "os", slug: "figentra-os" }],
      }),
    ]);
    expect(await vault.findProject("figentra-billing")).toEqual(PROJECT);
    expect(await vault.findProject("os")).toEqual({ id: "p2", name: "os", slug: "figentra-os" });
    expect(await vault.findProject("pay")).toBe(undefined);
  });

  it("tries each slug until the vault accepts one", async () => {
    const { vault, seen } = driver([
      (request) =>
        request.method === "POST" && request.url.endsWith("/api/v1/projects")
          ? (request.body as { slug: string }).slug === "os-vault"
            ? { status: 200, body: { project: { id: "p3", name: "os", slug: "os-vault" } } }
            : { status: 400, body: { message: "slug taken" } }
          : undefined,
    ]);
    expect(await vault.createProject("os", ["figentra-os", "os-vault"])).toEqual({
      id: "p3",
      name: "os",
      slug: "os-vault",
    });
    expect(
      seen
        .filter((request) => request.method === "POST")
        .map((request) => (request.body as { slug?: string }).slug),
    ).toEqual([undefined, "figentra-os", "os-vault"]);
  });

  it("reads an absent folder as empty and lists folder names", async () => {
    const { vault } = driver([
      on("GET", "path=%2Fruntime%2Fmissing", 404, { message: "Folder not found" }),
      on("GET", "/api/v1/folders?", 200, { folders: [{ name: "data" }, { name: "deploy" }] }),
    ]);
    expect(await vault.folders(PROJECT, "staging", "/runtime/missing")).toEqual([]);
    expect(await vault.folders(PROJECT, "staging", "/runtime")).toEqual(["data", "deploy"]);
  });

  it("lists names without asking for values, dropping any that come back", async () => {
    const { vault, seen } = driver([
      on("GET", "/api/v3/secrets/raw?", 200, {
        secrets: [
          { secretKey: "A", secretValue: "leaked-a", secretPath: "/runtime" },
          { secretKey: "B", secretPath: "/runtime/other" },
        ],
      }),
    ]);
    const names = await vault.secretNames(PROJECT, "staging", "/runtime");
    expect(names).toEqual(["A"]);
    expect(seen.at(-1)?.url).toContain("viewSecretValue=false");
  });

  it("creates by POST only, answering exists for a refused name in the folder, else throwing without the value", async () => {
    const created = driver([on("POST", "/api/v3/secrets/raw/NEW", 200, { secret: {} })]);
    expect(
      await created.vault.createSecret(PROJECT, "staging", "/runtime", {
        name: "NEW",
        value: "test-value-1",
      }),
    ).toBe("created");
    expect(created.seen.at(-1)).toMatchObject({
      method: "POST",
      body: { secretValue: "test-value-1", type: "shared" },
    });

    const existing = driver([
      on("POST", "/api/v3/secrets/raw/OLD", 400, { message: "Secret already exist" }),
      on("GET", "/api/v3/secrets/raw?", 200, {
        secrets: [{ secretKey: "OLD", secretPath: "/runtime" }],
      }),
    ]);
    expect(
      await existing.vault.createSecret(PROJECT, "staging", "/runtime", {
        name: "OLD",
        value: "test-value-2",
      }),
    ).toBe("exists");
    expect(existing.seen.some((request) => request.method === "PATCH")).toBe(false);

    const refused = driver([
      on("POST", "/api/v3/secrets/raw/BAD", 400, { message: "Folder not found" }),
      on("GET", "/api/v3/secrets/raw?", 200, { secrets: [] }),
    ]);
    const failure = await refused.vault
      .createSecret(PROJECT, "staging", "/runtime", { name: "BAD", value: "test-value-3" })
      .catch((error: unknown) => error as Error);
    expect(failure).toBeInstanceOf(Error);
    expect(String((failure as Error).message)).not.toContain("test-value-3");
  });

  it("pipes a stored value to the callback only, and answers false for an absent one", async () => {
    const { vault } = driver([
      on("GET", "/api/v3/secrets/raw/HELD?", 200, { secret: { secretValue: "test-value-4" } }),
      on("GET", "/api/v3/secrets/raw/GONE?", 404, { message: "Secret not found" }),
    ]);
    const got: string[] = [];
    expect(
      await vault.pipeSecret(PROJECT, "staging", "/runtime", "HELD", async (value) => {
        got.push(value);
      }),
    ).toBe(true);
    expect(got).toEqual(["test-value-4"]);
    expect(
      await vault.pipeSecret(PROJECT, "staging", "/runtime", "GONE", async () => {
        got.push("x");
      }),
    ).toBe(false);
    expect(got).toHaveLength(1);
  });

  it("adds an identity found by name, and adds a role without removing one", async () => {
    const fresh = driver([
      on("GET", "/memberships/identities", 200, { identityMemberships: [] }),
      on("POST", "/api/v1/identities/search", 200, {
        identities: [{ identity: { id: "i1", name: "box" } }],
      }),
      on("POST", "/memberships/identities/i1", 200, {}),
    ]);
    expect(await fresh.vault.identityRoles(PROJECT, "box")).toBe(undefined);
    await fresh.vault.grantIdentity(PROJECT, "box", "member");
    expect(fresh.seen.at(-1)).toMatchObject({
      method: "POST",
      body: { roles: [{ role: "member", isTemporary: false }] },
    });

    const member = driver([
      on("GET", "/memberships/identities", 200, {
        identityMemberships: [{ identity: { id: "i1", name: "box" }, roles: [{ role: "viewer" }] }],
      }),
      on("PATCH", "/memberships/identities/i1", 200, {}),
    ]);
    expect(await member.vault.identityRoles(PROJECT, "box")).toEqual(["viewer"]);
    await member.vault.grantIdentity(PROJECT, "box", "member");
    expect(member.seen.at(-1)).toMatchObject({
      method: "PATCH",
      body: {
        roles: [
          { role: "viewer", isTemporary: false },
          { role: "member", isTemporary: false },
        ],
      },
    });

    const unknown = driver([
      on("GET", "/memberships/identities", 200, { identityMemberships: [] }),
      on("POST", "/api/v1/identities/search", 200, { identities: [] }),
    ]);
    await expect(unknown.vault.grantIdentity(PROJECT, "ghost", "member")).rejects.toThrow(
      "no machine identity named ghost",
    );
  });
});
