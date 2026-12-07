/**
 * Stackra file contract:
 * Purpose: unit tests of `servicePrincipalPlan`, `servicePrincipalRowsOf` and `serviceAccountNameOf` (STA-3586): each
 *          principal gets an account per environment; a caller's key goes into its Worker (named by its `service.name`
 *          template) as `IDENTITY_SERVICE_ACCOUNT_KEY` or the secret its config names; a principal without a caller is
 *          accepted only; a member accepts the principals its `uses` names; a caller that is no member, does not run on
 *          Workers in the environment, is not a Workers member or names a malformed secret is refused with its path;
 *          the rows list each accepted principal by key with its subject, and an accepted principal with no subject
 *          is refused naming its account.
 * Boundary: test only; plain objects through `parseRunway`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0209 (decision 3); STA-3586.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { parseRunway } from "#core/functions/parse-runway.function";
import { serviceAccountNameOf } from "#core/functions/service-account-name-of.function";
import { servicePrincipalPlan } from "#core/functions/service-principal-plan.function";
import { servicePrincipalRowsOf } from "#core/functions/service-principal-rows-of.function";
import type { ServiceRunway } from "#core/types/service-runway.type";

/** Pay's ids, as OS access grants name them. */
const CHECKOUT_ID = "svc_01JA0000000000000000000017";
const PAYMENTS_ID = "svc_01JA0000000000000000000018";
const NOTIFY_ID = "svc_01JA0000000000000000000013";

/** A root runway sending services to Workers in production, with Pay's principals and `extra` merged in. */
function root(extra: Record<string, unknown> = {}) {
  return parseRunway("root", {
    version: 3,
    project: "pay",
    environments: {
      staging: { destinations: { services: "encore-cloud" } },
      production: { destinations: { services: "cloudflare-workers" } },
    },
    targets: {
      "cloudflare-workers": {
        members: {
          payments: { service: {} },
          checkout: { service: { name: "pay-{member}-{environment}" } },
        },
      },
    },
    resources: {
      "pay-payments": {
        kind: "service_principal",
        key: "pay.payments",
        id: PAYMENTS_ID,
        caller: "payments",
      },
      "pay-checkout": {
        kind: "service_principal",
        key: "pay.checkout",
        id: CHECKOUT_ID,
        caller: "checkout",
      },
      "notify-notifications": {
        kind: "service_principal",
        key: "notify.notifications",
        id: NOTIFY_ID,
      },
    },
    ...extra,
  });
}

/** A service runway with `uses` and the production config `config`. */
function member(uses: string[], config?: Record<string, unknown>): ServiceRunway {
  return parseRunway("service", {
    version: 3,
    uses,
    environments: config === undefined ? {} : { production: { config } },
  });
}

/** Pay's three members: checkout calls payments, payments takes Notify's callbacks, the ledger accepts payments. */
const MEMBERS = {
  checkout: member([]),
  payments: member(["pay-checkout", "notify-notifications"], {
    "identity.service_tokens": { keySecret: "PAY_SERVICE_KEY" },
  }),
  payments_ledger: member(["pay-payments"]),
};

/** The issue paths `run` refuses with. */
function pathsOf(run: () => unknown): string[] {
  try {
    run();
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error.issues.map((issue) => issue.path);
    throw error;
  }
  return [];
}

describe("servicePrincipalPlan", () => {
  it("names one account per principal and environment", () => {
    expect(serviceAccountNameOf("pay.payments", "production")).toBe("svc.pay.payments.production");
  });

  it("plans each caller's Worker and key secret, and what each member accepts", () => {
    expect(servicePrincipalPlan(root(), MEMBERS, "production")).toEqual({
      environment: "production",
      principals: [
        {
          resource: "notify-notifications",
          key: "notify.notifications",
          id: NOTIFY_ID,
          account: "svc.notify.notifications.production",
        },
        {
          resource: "pay-checkout",
          key: "pay.checkout",
          id: CHECKOUT_ID,
          account: "svc.pay.checkout.production",
          caller: {
            member: "checkout",
            worker: "pay-checkout-production",
            secret: "IDENTITY_SERVICE_ACCOUNT_KEY",
          },
        },
        {
          resource: "pay-payments",
          key: "pay.payments",
          id: PAYMENTS_ID,
          account: "svc.pay.payments.production",
          caller: { member: "payments", worker: "payments-production", secret: "PAY_SERVICE_KEY" },
        },
      ],
      receivers: {
        payments: ["pay-checkout", "notify-notifications"],
        payments_ledger: ["pay-payments"],
      },
    });
  });

  it("refuses a caller that cannot hold its key in the environment, naming the path", () => {
    expect(pathsOf(() => servicePrincipalPlan(root(), MEMBERS, "staging"))).toEqual([
      "resources.pay-checkout.caller",
    ]);
    expect(
      pathsOf(() => servicePrincipalPlan(root(), { payments: MEMBERS.payments }, "production")),
    ).toEqual(["resources.pay-checkout.caller"]);
    const unlisted = root({
      targets: { "cloudflare-workers": { members: { checkout: { service: {} } } } },
    });
    expect(pathsOf(() => servicePrincipalPlan(unlisted, MEMBERS, "production"))).toEqual([
      "resources.pay-payments.caller",
    ]);
    const malformed = {
      ...MEMBERS,
      payments: member([], { "identity.service_tokens": { keySecret: "lower" } }),
    };
    expect(pathsOf(() => servicePrincipalPlan(root(), malformed, "production"))).toEqual([
      "environments.production.config.identity.service_tokens.keySecret",
    ]);
  });
});

describe("servicePrincipalRowsOf", () => {
  const plan = servicePrincipalPlan(root(), MEMBERS, "production");

  it("lists each accepted principal by key with its subject", () => {
    const subjects = new Map([
      ["pay-checkout", "200"],
      ["pay-payments", "300"],
      ["notify-notifications", "100"],
    ]);
    expect(servicePrincipalRowsOf(plan, subjects)).toEqual({
      payments: [
        { subject: "100", id: NOTIFY_ID, key: "notify.notifications" },
        { subject: "200", id: CHECKOUT_ID, key: "pay.checkout" },
      ],
      payments_ledger: [{ subject: "300", id: PAYMENTS_ID, key: "pay.payments" }],
    });
  });

  it("refuses an accepted principal whose account does not exist yet, naming it", () => {
    expect(() => servicePrincipalRowsOf(plan, new Map([["pay-checkout", "200"]]))).toThrow(
      new RunwayUnresolvedError(
        "payments accepts notify.notifications, whose service account svc.notify.notifications.production does not exist yet: run runway principals production --apply in the repository that owns notify.notifications first",
      ),
    );
  });
});
