/**
 * Stackra file contract:
 * Purpose: unit tests of `ZitadelServiceAccountsDriver` (STA-3586): it finds a machine user by exact user name (none is
 *          `null`, two are refused), creates one with JWT access tokens and answers its id, answers the latest expiry
 *          of its keys (none is `null`, a date that does not parse is refused), and issues a JSON key whose
 *          decoded file it answers; it lists the keys' ids, issue and expiry dates (a bad date is refused) and removes a
 *          key, a 404 counting as gone (STA-3977 F9); each call goes to the issuer's management API with the provisioner token and the
 *          organisation header; a missing issuer or token, a failed call, and a key that is not that account's key
 *          file are refused without quoting the token or the file.
 * Boundary: test only; `fetch` and the job's environment are replaced on the driver, so nothing reaches ZITADEL.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0209 (decision 3); ADR 0173; STA-3586; STA-3977 (F9).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ZitadelServiceAccountsDriver } from "#node/drivers/zitadel-service-accounts.driver";

/** The provisioner token; it must never reach an error. */
const TOKEN = "pat-secret-value";

/** One recorded request. */
type Sent = { url: string; method: string; headers: Record<string, string>; body: unknown };

/** A driver whose `fetch` answers `answers` in order and records each request. */
function driver(
  answers: { status?: number; body: unknown }[],
  env: Record<string, string | undefined> = {
    STACKRA_ZITADEL_ISSUER: "https://id.example.com/",
    STACKRA_ZITADEL_PROVISIONER_TOKEN: TOKEN,
    STACKRA_ZITADEL_ORGANIZATION_ID: "org-1",
  },
) {
  const sent: Sent[] = [];
  const accounts = new ZitadelServiceAccountsDriver();
  accounts.env = env;
  accounts.fetch = (async (url: string, init: RequestInit) => {
    sent.push({
      url,
      method: init.method ?? "GET",
      headers: init.headers as Record<string, string>,
      body: init.body === undefined ? undefined : JSON.parse(init.body as string),
    });
    const answer = answers.shift() ?? { body: {} };
    return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 });
  }) as typeof fetch;
  return { accounts, sent };
}

/** The base64 key details ZITADEL answers for `file`. */
const details = (file: unknown): string => Buffer.from(JSON.stringify(file)).toString("base64");

describe(ZitadelServiceAccountsDriver, () => {
  it("finds a machine user by exact user name through the management API", async () => {
    const { accounts, sent } = driver([{ body: { result: [{ id: "300" }] } }, { body: {} }]);

    expect(await accounts.find("svc.pay.payments.production")).toBe("300");
    expect(await accounts.find("svc.pay.checkout.production")).toBeNull();
    expect(sent[0]).toEqual({
      url: "https://id.example.com/management/v1/users/_search",
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${TOKEN}`,
        "x-zitadel-orgid": "org-1",
      },
      body: {
        query: { limit: 2 },
        queries: [
          {
            userNameQuery: {
              userName: "svc.pay.payments.production",
              method: "TEXT_QUERY_METHOD_EQUALS",
            },
          },
        ],
      },
    });
  });

  it("refuses a user name two users hold", async () => {
    const { accounts } = driver([{ body: { result: [{ id: "1" }, { id: "2" }] } }]);
    await expect(accounts.find("svc.pay.payments.production")).rejects.toThrow(
      "ZITADEL: 2 users are named svc.pay.payments.production; keep one",
    );
  });

  it("creates a machine user that signs in with JWT access tokens", async () => {
    const { accounts, sent } = driver([{ body: { userId: "300" } }]);

    expect(await accounts.create("svc.pay.payments.production", "pay.payments")).toBe("300");
    expect(sent[0]?.url).toBe("https://id.example.com/management/v1/users/machine");
    expect(sent[0]?.body).toEqual({
      userName: "svc.pay.payments.production",
      name: "svc.pay.payments.production",
      description: "pay.payments",
      accessTokenType: "ACCESS_TOKEN_TYPE_JWT",
    });
  });

  it("answers the latest expiry of the account's keys, or null when it has none", async () => {
    const { accounts, sent } = driver([
      {
        body: {
          result: [
            { id: "k1", type: "KEY_TYPE_JSON", expirationDate: "2027-01-01T00:00:00Z" },
            { id: "k2", type: "KEY_TYPE_JSON", expirationDate: "2027-12-07T00:00:00Z" },
          ],
        },
      },
      { body: {} },
      { body: { result: [{ id: "k3", expirationDate: "soon" }] } },
    ]);

    expect(await accounts.keyExpiry("300")).toEqual(new Date("2027-12-07T00:00:00.000Z"));
    expect(sent[0]?.url).toBe("https://id.example.com/management/v1/users/300/keys/_search");
    expect(sent[0]?.body).toEqual({ query: { limit: 1000 } });
    expect(await accounts.keyExpiry("300")).toBeNull();
    await expect(accounts.keyExpiry("300")).rejects.toThrow(
      "ZITADEL: the key k3 of 300 came back without a valid expiry",
    );
  });

  it("lists the keys' ids and dates, and refuses one without a valid issue date", async () => {
    const { accounts, sent } = driver([
      {
        body: {
          result: [
            {
              id: "k1",
              expirationDate: "2027-12-07T00:00:00Z",
              details: { creationDate: "2026-12-07T00:00:00Z" },
            },
          ],
        },
      },
      { body: { result: [{ id: "k2", expirationDate: "2027-12-07T00:00:00Z" }] } },
    ]);

    expect(await accounts.listKeys("300")).toEqual([
      {
        id: "k1",
        createdAt: new Date("2026-12-07T00:00:00.000Z"),
        expiresAt: new Date("2027-12-07T00:00:00.000Z"),
      },
    ]);
    expect(sent[0]?.url).toBe("https://id.example.com/management/v1/users/300/keys/_search");
    await expect(accounts.listKeys("300")).rejects.toThrow(
      "ZITADEL: the key k2 of 300 came back without a valid id, issue date or expiry",
    );
  });

  it("removes a key, and takes a 404 as already gone", async () => {
    const { accounts, sent } = driver([
      { body: {} },
      { status: 404, body: { message: "not found" } },
    ]);

    await accounts.revokeKey("300", "k1");
    await accounts.revokeKey("300", "k1");
    expect(sent.map(({ url, method }) => `${method} ${url}`)).toEqual([
      "DELETE https://id.example.com/management/v1/users/300/keys/k1",
      "DELETE https://id.example.com/management/v1/users/300/keys/k1",
    ]);
    expect(sent[0]?.headers["authorization"]).toBe(`Bearer ${TOKEN}`);
  });

  it("issues a JSON key and answers its decoded file", async () => {
    const file = {
      type: "serviceaccount",
      keyId: "k1",
      key: "-----BEGIN RSA PRIVATE KEY-----",
      userId: "300",
    };
    const { accounts, sent } = driver([{ body: { keyId: "k1", keyDetails: details(file) } }]);
    const key = await accounts.issueKey("300", new Date("2027-12-07T00:00:00.000Z"));

    expect(key).toEqual({ id: "k1", file: JSON.stringify(file) });
    expect(sent[0]?.url).toBe("https://id.example.com/management/v1/users/300/keys");
    expect(sent[0]?.body).toEqual({
      type: "KEY_TYPE_JSON",
      expirationDate: "2027-12-07T00:00:00.000Z",
    });
  });

  it("refuses a key that is not that account's key file, without quoting it", async () => {
    const other = { keyId: "k1", key: "PRIVATE-MATERIAL", userId: "999" };
    const { accounts } = driver([
      { body: { keyId: "k1", keyDetails: details(other) } },
      { body: { keyId: "k2", keyDetails: Buffer.from("PRIVATE-MATERIAL{").toString("base64") } },
    ]);

    const wrong = await accounts.issueKey("300", new Date()).catch((error: unknown) => error);
    const broken = await accounts.issueKey("300", new Date()).catch((error: unknown) => error);
    for (const error of [wrong, broken]) {
      expect(error).toBeInstanceOf(RunwayUnresolvedError);
      expect(String(error)).not.toContain("PRIVATE-MATERIAL");
    }
    expect(String(wrong)).toContain(
      "ZITADEL: the key k1 of 300 is not a key file for that account",
    );
  });

  it("refuses a missing issuer or token, and a failed call, without the token", async () => {
    const noIssuer = driver([], { STACKRA_ZITADEL_PROVISIONER_TOKEN: TOKEN }).accounts;
    await expect(noIssuer.find("x")).rejects.toThrow(
      "STACKRA_ZITADEL_ISSUER must hold the ZITADEL instance's https URL (https://id.example.com)",
    );
    const noToken = driver([], { STACKRA_ZITADEL_ISSUER: "https://id.example.com" }).accounts;
    await expect(noToken.find("x")).rejects.toThrow("STACKRA_ZITADEL_PROVISIONER_TOKEN is not set");
    const refused = driver([
      { status: 403, body: { code: 7, message: "No matching permissions found" } },
    ]);
    const failure = await refused.accounts.create("x", "y").catch((error: unknown) => error);
    expect(String(failure)).toContain(
      "ZITADEL: create service account: HTTP 403 (No matching permissions found)",
    );
    expect(String(failure)).not.toContain(TOKEN);
  });
});
