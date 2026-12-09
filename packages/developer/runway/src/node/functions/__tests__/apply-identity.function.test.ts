/**
 * Stackra file contract:
 * Purpose: unit tests of `applyIdentity` (STA-3856): a dry run prints the plan and calls nothing; an applied run makes
 *          the organisation, project, apps, admin user with its roles and token, and the events target with its event
 *          executions, and writes each value under its names at every location that takes it (the billing product only its
 *          narrowed names), never printing a value; a second run issues nothing and changes nothing; drifted callbacks
 *          and endpoint are brought in line; `rotate` issues every secret again; a token running out is renewed; a
 *          failed write of an issued secret is refused naming `--rotate`; an applied run outside a proved CI job, or
 *          with a token life out of range, is refused before any call.
 * Boundary: test only; the memory driver stands in for ZITADEL and a recording vault for the vault, so nothing leaves
 *           the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; ADR 0482 (decision 7); STA-3856.
 */
import { Driver } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultWriter } from "#core/ports/vault-writer.port";
import type { IdentityApplyPlan } from "#core/types/identity-apply-plan.type";
import { MemoryIdentityProviderAdminDriver } from "#node/drivers/memory-identity-provider-admin.driver";
import { applyIdentity } from "#node/functions/apply-identity.function";

/** A vault that keeps what it is given, so a test can check values went where they belong; `fail` refuses a name. */
class RecordingVault extends Driver(VaultWriter) {
  /** `<path>/<name>` to value. */
  readonly values = new Map<string, string>();

  /** A name whose write throws. */
  fail: string | undefined;

  /** Records the value, or throws for `fail`. */
  override async write(path: string, name: string, value: string): Promise<void> {
    if (name === this.fail) throw new RunwayUnresolvedError(`vault: create ${name}: HTTP 403`);
    this.values.set(`${path}/${name}`, value);
  }
}

/** The platform staging plan: a console BFF, a mobile app, the admin, the target; the billing product takes three names. */
const PLAN: IdentityApplyPlan = {
  environment: "staging",
  instance: "nonprod",
  issuer: "https://id.staging.acme.example",
  environments: ["dev", "preview", "staging"],
  tokenVariable: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN",
  org: "Acme",
  project: "acme-platform",
  audience: ["STACKRA_BEARER_AUDIENCE"],
  apps: [
    {
      key: "console",
      kind: "bff",
      redirectUris: ["https://console.staging.acme.example/auth/callback"],
      postLogoutRedirectUris: [],
      devMode: false,
      deviceCode: false,
      secret: ["IDENTITY_BFF_CLIENT_SECRET"],
      clientId: ["IDENTITY_BFF_CLIENT_ID"],
    },
    {
      key: "mobile",
      kind: "native",
      redirectUris: ["acme://auth/callback"],
      postLogoutRedirectUris: [],
      devMode: false,
      deviceCode: false,
      secret: [],
      clientId: [],
    },
  ],
  admin: {
    userName: "identity-admin",
    roles: ["IAM_ORG_MANAGER"],
    secret: ["IDENTITY_IDP_ADMIN_TOKEN"],
    tokenDays: 365,
  },
  events: {
    target: "auth-events",
    endpoint: "https://identity.staging.acme.example/idp/events",
    timeoutSeconds: 10,
    types: ["user.locked", "session.terminated"],
    secret: ["IDENTITY_IDP_EVENTS_SIGNING_KEY"],
  },
  vault: [
    { path: "acme-platform/staging:/runtime", names: null },
    {
      path: "acme-billing/staging:/runtime",
      names: ["STACKRA_BEARER_AUDIENCE", "IDENTITY_BFF_CLIENT_SECRET", "IDENTITY_IDP_ADMIN_TOKEN"],
    },
  ],
};

/** A fixed clock: 9 Dec 2026. */
const NOW = () => new Date("2026-12-09T00:00:00.000Z");

/** Runs the stage with the memory IdP and the recording vault. */
async function run(
  options: { apply?: boolean; rotate?: boolean; ci?: boolean; tokenDays?: number } = {},
  idp = new MemoryIdentityProviderAdminDriver(),
  vault = new RecordingVault(),
  plan: IdentityApplyPlan = PLAN,
) {
  const lines: string[] = [];
  const outcome = await applyIdentity(plan, {
    idp,
    vault,
    apply: options.apply ?? true,
    rotate: options.rotate,
    tokenDays: options.tokenDays,
    ci: options.ci ?? true,
    now: NOW,
    log: (line) => lines.push(line),
  });
  return { outcome, idp, vault, lines };
}

describe(applyIdentity, () => {
  it("prints the plan and calls nothing on a dry run", async () => {
    const { outcome, idp, vault, lines } = await run({ apply: false });

    expect(outcome).toEqual({ applied: false, clientIds: {}, written: [] });
    expect([idp.calls, [...vault.values.keys()]]).toEqual([[], []]);
    expect(lines).toContain(
      "organisation Acme, project acme-platform: its id goes under STACKRA_BEARER_AUDIENCE",
    );
    expect(lines).toContain(
      "vault acme-billing/staging:/runtime: STACKRA_BEARER_AUDIENCE, IDENTITY_BFF_CLIENT_SECRET, IDENTITY_IDP_ADMIN_TOKEN",
    );
  });

  it("bootstraps the instance and writes every issued value where it belongs, printing none", async () => {
    const { outcome, idp, vault, lines } = await run();

    expect(idp.calls).toEqual([
      "createOrganization Acme",
      "createProject org-1 acme-platform",
      "createApp project-2 console",
      "createApp project-2 mobile",
      "createMachineUser org-1 identity-admin",
      "grantInstanceRoles user-8 IAM_ORG_MANAGER",
      "issueToken user-8 2027-12-09T00:00:00.000Z",
      "createTarget auth-events",
      "setEventExecutions target-11 2",
    ]);
    expect(outcome).toEqual({
      applied: true,
      organizationId: "org-1",
      projectId: "project-2",
      clientIds: { console: "client-4", mobile: "client-7" },
      adminUserId: "user-8",
      targetId: "target-11",
      written: [
        "acme-platform/staging:/runtime/STACKRA_BEARER_AUDIENCE",
        "acme-billing/staging:/runtime/STACKRA_BEARER_AUDIENCE",
        "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_SECRET",
        "acme-billing/staging:/runtime/IDENTITY_BFF_CLIENT_SECRET",
        "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_ID",
        "acme-platform/staging:/runtime/IDENTITY_IDP_ADMIN_TOKEN",
        "acme-billing/staging:/runtime/IDENTITY_IDP_ADMIN_TOKEN",
        "acme-platform/staging:/runtime/IDENTITY_IDP_EVENTS_SIGNING_KEY",
      ],
    });
    expect(Object.fromEntries(vault.values)).toEqual({
      "acme-platform/staging:/runtime/STACKRA_BEARER_AUDIENCE": "project-2",
      "acme-billing/staging:/runtime/STACKRA_BEARER_AUDIENCE": "project-2",
      "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_SECRET": "memory-secret-5",
      "acme-billing/staging:/runtime/IDENTITY_BFF_CLIENT_SECRET": "memory-secret-5",
      "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_ID": "client-4",
      "acme-platform/staging:/runtime/IDENTITY_IDP_ADMIN_TOKEN": "memory-token-10",
      "acme-billing/staging:/runtime/IDENTITY_IDP_ADMIN_TOKEN": "memory-token-10",
      "acme-platform/staging:/runtime/IDENTITY_IDP_EVENTS_SIGNING_KEY": "memory-signing-key-12",
    });
    expect(lines).toContain("app.bearer.audience: project-2");
    expect(lines.join("\n")).not.toMatch(/memory-(secret|token|signing-key)/);
  });

  it("issues and changes nothing on a second run, writing the ids again", async () => {
    const first = await run();
    const before = first.idp.calls.length;
    const second = await run({}, first.idp);

    expect(first.idp.calls.slice(before)).toEqual([]);
    expect(second.outcome.written).toEqual([
      "acme-platform/staging:/runtime/STACKRA_BEARER_AUDIENCE",
      "acme-billing/staging:/runtime/STACKRA_BEARER_AUDIENCE",
      "acme-platform/staging:/runtime/IDENTITY_BFF_CLIENT_ID",
    ]);
    expect(second.lines).toContain(
      "identity-admin keeps its token, valid until 2027-12-09; --rotate issues a new one",
    );
  });

  it("brings drifted callbacks and endpoint in line without issuing a secret", async () => {
    const { idp } = await run();
    const before = idp.calls.length;
    const moved: IdentityApplyPlan = {
      ...PLAN,
      apps: PLAN.apps
        .slice(0, 1)
        .map((app) => ({ ...app, redirectUris: ["https://console.staging.acme.example/cb"] })),
      events:
        PLAN.events === null
          ? null
          : { ...PLAN.events, endpoint: "https://identity.staging.acme.example/events" },
    };
    const { vault } = await run({}, idp, undefined, moved);

    expect(idp.calls.slice(before)).toEqual([
      "updateApp project-2 console",
      "updateTarget auth-events",
    ]);
    expect(
      [...vault.values.keys()].some((key) => key.endsWith("SECRET") || key.endsWith("KEY")),
    ).toBe(false);
  });

  it("issues every secret again with rotate", async () => {
    const { idp } = await run();
    const before = idp.calls.length;
    const { vault } = await run({ rotate: true }, idp);

    expect(idp.calls.slice(before)).toEqual([
      "rotateAppSecret project-2 app-3",
      "issueToken user-8 2027-12-09T00:00:00.000Z",
      "updateTarget auth-events rotate",
    ]);
    expect(
      vault.values.get("acme-platform/staging:/runtime/IDENTITY_IDP_EVENTS_SIGNING_KEY"),
    ).toMatch(/^memory-signing-key-/);
  });

  it("renews an admin token that runs out within the window", async () => {
    const idp = new MemoryIdentityProviderAdminDriver();
    await run({}, idp);
    idp.tokens.set("user-8", [new Date("2026-12-20T00:00:00.000Z")]);
    const before = idp.calls.length;
    const { lines } = await run({}, idp);

    expect(idp.calls.slice(before)).toEqual(["issueToken user-8 2027-12-09T00:00:00.000Z"]);
    expect(lines).toContain(
      "identity-admin's token ends 2026-12-20, within 30 days: issuing a new one",
    );
  });

  it("refuses an issued secret it could not write, naming --rotate", async () => {
    const vault = new RecordingVault();
    vault.fail = "IDENTITY_BFF_CLIENT_SECRET";

    await expect(run({}, undefined, vault)).rejects.toThrow(
      "issued the client secret of console but did not write it into acme-platform/staging:/runtime as IDENTITY_BFF_CLIENT_SECRET: vault: create IDENTITY_BFF_CLIENT_SECRET: HTTP 403. Fix that, then run runway identity apply staging --rotate",
    );
  });

  it("refuses an applied run outside a proved CI job, or with a token life out of range, before any call", async () => {
    const idp = new MemoryIdentityProviderAdminDriver();

    await expect(run({ ci: false }, idp)).rejects.toThrow("runs only in a CI job");
    await expect(run({ tokenDays: 0 }, idp)).rejects.toThrow("--token-days must be a whole number");
    expect(idp.calls).toEqual([]);
  });
});
