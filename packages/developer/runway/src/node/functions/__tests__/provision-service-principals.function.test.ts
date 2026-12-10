/**
 * Stackra file contract:
 * Purpose: unit tests of `provisionServicePrincipals` and `writeServicePrincipalRows` (STA-3586): a dry run prints the
 *          plan and calls nothing; an applied run creates a missing caller account, writes a new key into the caller's
 *          Worker secret valid for the asked days, leaves an existing account's key alone unless rotating, issues one
 *          for an existing account with no key or a key running out, refuses a failed write naming --rotate, looks a
 *          foreign principal up only, and answers each receiver's rows; a second run changes nothing; an applied run
 *          outside a proved CI job, or with a key life out of range, is refused before any call; the keys a newer key
 *          replaced stay valid through the grace period and the first run after it revokes them (STA-3977 F9); the
 *          rows go into each
 *          receiving member's runway.yaml under its environment's config, keeping the file's comments.
 * Boundary: test only; the memory drivers stand in for ZITADEL and the Worker's secrets, and the rows are written into
 *           a temporary folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0209 (decision 3); ADR 0482 (decision 7); STA-3586; STA-3977 (F9).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";
import { MemoryServiceAccountsDriver } from "#node/drivers/memory-service-accounts.driver";
import { MemoryVaultWriterDriver } from "#node/drivers/memory-vault-writer.driver";
import { provisionServicePrincipals } from "#node/functions/provision-service-principals.function";
import { writeServicePrincipalRows } from "#node/functions/write-service-principal-rows.function";

/** Pay's payments calls with its own principal; the ledger accepts it and Notify's. */
const PLAN: ServicePrincipalPlan = {
  environment: "production",
  principals: [
    {
      resource: "notify-notifications",
      key: "notify.notifications",
      id: "svc_01JA0000000000000000000013",
      account: "svc.notify.notifications.production",
    },
    {
      resource: "pay-payments",
      key: "pay.payments",
      id: "svc_01JA0000000000000000000018",
      account: "svc.pay.payments.production",
      caller: {
        member: "payments",
        worker: "payments-production",
        secret: "IDENTITY_SERVICE_ACCOUNT_KEY",
      },
    },
  ],
  receivers: { payments_ledger: ["pay-payments", "notify-notifications"] },
};

/** A fixed clock: 7 Dec 2026. */
const NOW = () => new Date("2026-12-07T00:00:00.000Z");

/** Runs the provisioning with memory drivers; Notify's account exists already. */
async function run(
  options: { apply: boolean; rotate?: boolean; ci?: boolean; keyDays?: number },
  accounts = seeded(),
  secrets: VaultWriter & { readonly names: string[] } = new MemoryVaultWriterDriver(),
) {
  const lines: string[] = [];
  const outcome = await provisionServicePrincipals({
    plan: PLAN,
    github: undefined,
    accounts,
    secrets,
    apply: options.apply,
    rotate: options.rotate ?? false,
    keyDays: options.keyDays ?? 365,
    log: (line) => lines.push(line),
    ci: options.ci ?? true,
    now: NOW,
  });
  return { outcome, accounts, secrets, lines };
}

/** The identity provider with Notify's account only. */
function seeded(): MemoryServiceAccountsDriver {
  const accounts = new MemoryServiceAccountsDriver();
  accounts.accounts.set("svc.notify.notifications.production", "100");
  return accounts;
}

describe("provisionServicePrincipals", () => {
  it("prints the plan and calls nothing on a dry run", async () => {
    const { outcome, accounts, secrets, lines } = await run({ apply: false, ci: false });

    expect(lines).toEqual([
      "notify.notifications (svc_01JA0000000000000000000013): account svc.notify.notifications.production, owned by another repository, accepted only",
      "pay.payments (svc_01JA0000000000000000000018): account svc.pay.payments.production, key in Worker payments-production as IDENTITY_SERVICE_ACCOUNT_KEY",
      "payments_ledger accepts pay-payments, notify-notifications",
    ]);
    expect([accounts.calls, secrets.names, outcome.rows]).toEqual([[], [], {}]);
  });

  it("creates the caller's account, writes its key into its Worker and answers the rows", async () => {
    const { outcome, accounts, secrets, lines } = await run({ apply: true });
    const subject = accounts.accounts.get("svc.pay.payments.production") ?? "";

    expect(accounts.calls).toEqual([
      "create svc.pay.payments.production",
      `issueKey ${subject} 2027-12-07T00:00:00.000Z`,
    ]);
    expect(secrets.names).toEqual(["payments-production/IDENTITY_SERVICE_ACCOUNT_KEY"]);
    expect(lines.slice(3)).toEqual([
      `created svc.pay.payments.production (${subject})`,
      "wrote key key-2 of svc.pay.payments.production into payments-production as IDENTITY_SERVICE_ACCOUNT_KEY, valid until 2027-12-07",
    ]);
    expect(outcome.rows).toEqual({
      payments_ledger: [
        { subject: "100", id: "svc_01JA0000000000000000000013", key: "notify.notifications" },
        { subject, id: "svc_01JA0000000000000000000018", key: "pay.payments" },
      ],
    });
  });

  it("leaves an existing account's key alone, and rotates it when asked", async () => {
    const accounts = seeded();
    accounts.accounts.set("svc.pay.payments.production", "300");
    accounts.keys.set("300", [new Date("2027-06-01T00:00:00.000Z")]);
    const again = await run({ apply: true }, accounts);
    expect([again.accounts.calls, again.secrets.names]).toEqual([[], []]);
    expect(again.lines.at(-1)).toBe(
      "svc.pay.payments.production exists (300): payments-production keeps its key, valid until 2027-06-01; --rotate issues a new one",
    );

    const rotated = await run({ apply: true, rotate: true, keyDays: 90 }, accounts);
    expect(rotated.accounts.calls).toEqual(["issueKey 300 2027-03-07T00:00:00.000Z"]);
    expect(rotated.secrets.names).toEqual(["payments-production/IDENTITY_SERVICE_ACCOUNT_KEY"]);
  });

  it("issues a key for an existing account with none, or whose key runs out within the window", async () => {
    const bare = seeded();
    bare.accounts.set("svc.pay.payments.production", "300");
    const mended = await run({ apply: true }, bare);
    expect(mended.accounts.calls).toEqual(["issueKey 300 2027-12-07T00:00:00.000Z"]);
    expect(mended.secrets.names).toEqual(["payments-production/IDENTITY_SERVICE_ACCOUNT_KEY"]);
    expect(mended.lines).toContain(
      "svc.pay.payments.production exists (300) with no key: issuing one",
    );

    const ending = seeded();
    ending.accounts.set("svc.pay.payments.production", "300");
    ending.keys.set("300", [new Date("2026-12-20T00:00:00.000Z")]);
    const renewed = await run({ apply: true }, ending);
    expect(renewed.accounts.calls).toEqual(["issueKey 300 2027-12-07T00:00:00.000Z"]);
    expect(renewed.lines).toContain(
      "svc.pay.payments.production exists (300): its key ends 2026-12-20, within 30 days: issuing a new one",
    );

    // A key life of 10 days renews within 5, not 30: a 10-day key issued today is kept on the next run.
    const short = seeded();
    short.accounts.set("svc.pay.payments.production", "300");
    short.keys.set("300", [new Date("2026-12-17T00:00:00.000Z")]);
    expect((await run({ apply: true, keyDays: 10 }, short)).accounts.calls).toEqual([]);
  });

  it("refuses a key it issued but did not write, naming --rotate and never the key", async () => {
    /** A Worker whose secret write fails, reported as runway's drivers report it: names only. */
    class FailingWriter extends MemoryVaultWriterDriver {
      override async write(path: string, name: string): Promise<void> {
        throw new RunwayUnresolvedError(`the Worker ${path} refused ${name}`);
      }
    }
    const failure = await run({ apply: true }, seeded(), new FailingWriter()).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(RunwayUnresolvedError);
    expect(String(failure)).toContain(
      "issued key key-2 of svc.pay.payments.production but did not write it into payments-production as IDENTITY_SERVICE_ACCOUNT_KEY: the Worker payments-production refused IDENTITY_SERVICE_ACCOUNT_KEY. Fix that, then run runway principals production --apply --rotate",
    );
    expect(String(failure)).not.toContain("stand-in");
  });

  it("refuses rows for a foreign principal whose account does not exist yet", async () => {
    await expect(run({ apply: true }, new MemoryServiceAccountsDriver())).rejects.toThrow(
      "payments_ledger accepts notify.notifications, whose service account svc.notify.notifications.production does not exist yet",
    );
  });

  it("refuses to apply outside a proved CI job or with a key life out of range, before any call", async () => {
    const accounts = seeded();
    await expect(run({ apply: true, ci: false }, accounts)).rejects.toThrow(RunwayUnresolvedError);
    await expect(run({ apply: true, keyDays: 0 }, accounts)).rejects.toThrow(
      "--key-days must be a whole number from 1 to 3650",
    );
    expect(accounts.calls).toEqual([]);
  });
});

describe("provisionServicePrincipals revoking replaced keys (STA-3977 F9)", () => {
  it("keeps the replaced key through the grace period, then the next run revokes it", async () => {
    const accounts = seeded();
    accounts.accounts.set("svc.pay.payments.production", "300");
    accounts.issued.set("300", [
      {
        id: "old",
        createdAt: new Date("2026-06-01T00:00:00.000Z"),
        expiresAt: new Date("2027-06-01T00:00:00.000Z"),
      },
    ]);
    accounts.keys.set("300", [new Date("2027-06-01T00:00:00.000Z")]);
    accounts.now = NOW;

    const rotated = await run({ apply: true, rotate: true }, accounts);
    expect(rotated.accounts.calls).toEqual(["issueKey 300 2027-12-07T00:00:00.000Z"]);
    expect(rotated.lines.at(-1)).toBe(
      "svc.pay.payments.production: 1 older key(s) stay valid until 2026-12-08T00:00:00.000Z, then the next run revokes them",
    );

    // a day later, the scheduled run keeps the new key and revokes the old one
    const lines: string[] = [];
    await provisionServicePrincipals({
      plan: PLAN,
      github: undefined,
      accounts,
      secrets: new MemoryVaultWriterDriver(),
      apply: true,
      rotate: false,
      keyDays: 365,
      log: (line) => lines.push(line),
      ci: true,
      now: () => new Date("2026-12-08T00:00:00.000Z"),
    });
    expect(accounts.calls.at(-1)).toBe("revokeKey 300 old");
    expect(lines.at(-1)).toBe("revoked key old of svc.pay.payments.production, replaced by key-1");
    expect((await accounts.listKeys("300")).map((key) => key.id)).toEqual(["key-1"]);
  });

  it("revokes nothing for an account with one key", async () => {
    const accounts = seeded();
    accounts.accounts.set("svc.pay.payments.production", "300");
    accounts.keys.set("300", [new Date("2027-06-01T00:00:00.000Z")]);

    expect((await run({ apply: true }, accounts)).accounts.calls).toEqual([]);
  });
});

describe("writeServicePrincipalRows", () => {
  it("puts each member's rows under its environment's config, keeping the file's comments", () => {
    const repository = mkdtempSync(join(tmpdir(), "runway-principals-"));
    try {
      mkdirSync(join(repository, "services/payments_ledger"), { recursive: true });
      writeFileSync(
        join(repository, "services/payments_ledger/runway.yaml"),
        "# the ledger\nversion: 3\nenvironments:\n  production:\n    config:\n      ledger: { strict: true }\n",
      );
      const rows = {
        payments_ledger: [
          { subject: "300", id: "svc_01JA0000000000000000000018", key: "pay.payments" },
        ],
      };

      expect(
        writeServicePrincipalRows(
          repository,
          { payments_ledger: "services/payments_ledger" },
          "production",
          rows,
        ),
      ).toEqual(["services/payments_ledger/runway.yaml"]);
      const text = readFileSync(join(repository, "services/payments_ledger/runway.yaml"), "utf8");
      expect(text.startsWith("# the ledger\n")).toBe(true);
      expect(parse(text).environments.production.config).toEqual({
        ledger: { strict: true },
        "identity.service_principals": { principals: rows.payments_ledger },
      });
      expect(() => writeServicePrincipalRows(repository, {}, "production", rows)).toThrow(
        "payments_ledger has no runway.yaml to write its accepted callers into",
      );
    } finally {
      rmSync(repository, { recursive: true, force: true });
    }
  });
});
