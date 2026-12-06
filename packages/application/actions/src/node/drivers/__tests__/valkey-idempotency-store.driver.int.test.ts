/**
 * Stackra file contract:
 * Purpose: integration tests of `ValkeyIdempotencyStoreDriver` on a real Valkey: its holder-token scripts as the server
 *          runs them (STA-2797). A claim holds a free key for its lease under the call's holder token and answers the
 *          record another call holds without it; of many calls racing on one key exactly one holds it; `complete`
 *          writes the done record for the replay window while this call holds the key or it is free (a lapsed key
 *          takes the late completion), and writes nothing over another call's claim; `extend` keeps this call's claim
 *          held and answers false over another's; `completeRefused` writes the refusal with a fresh lifetime;
 *          `release` frees only this call's claim, never a done record; a lapsed key is free to claim again.
 * Boundary: integration tier (`.int`): needs Docker for the Testcontainers Valkey (`useValkey`). Each test uses keys of
 *           its own and holder tokens of its own.
 * Runtime: node (vitest)
 * Governing contract: ADR 0136 (decision 3); ADR 0150 (the Valkey client); ADR 0173; ADR 0182 (integration tier);
 *                     STA-2797; STA-2802.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { ErrorKind } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { StoresConfig } from "#config/stores.config";
import { useValkey } from "#node/__tests__/fixtures/valkey.fixture";
import { ValkeyIdempotencyStoreDriver } from "#node/drivers/valkey-idempotency-store.driver";

const valkey = useValkey();

/** The fixture's server as the `ACTIONS_VALKEY_URL` secret. */
class StoreSecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "ACTIONS_VALKEY_URL" ? valkey.url : undefined;
  }
}

/** A store over the fixture's server, as one instance of a service has; closed after the file. */
const store = (): ValkeyIdempotencyStoreDriver =>
  valkey.track(
    new ValkeyIdempotencyStoreDriver(
      buildConfig(StoresConfig, {
        values: { valkey: { keyPrefix: "it:" } },
        secrets: new StoreSecrets(),
      }),
    ),
  );

const DAY = Duration.hours(24);

/** The record stored under scoped key `key`, parsed. */
const stored = async (key: string): Promise<unknown> => {
  const text = await valkey.client.get(`it:idempotency:${key}`);
  return text === null ? undefined : JSON.parse(text);
};

/** Resolves after `milliseconds`. */
const sleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** The held record of `holder`'s claim for `fingerprint`, as the driver stores it: its holder first. */
const held = (fingerprint: string, holder: string): unknown => ({
  holder,
  fingerprint,
  done: false,
});

describe(ValkeyIdempotencyStoreDriver, () => {
  it("holds a free key with its TTL and answers the held record to another call", async () => {
    await expect(store().claim("k1", "fp-1", DAY, "h1")).resolves.toBeUndefined();
    expect(await stored("k1")).toEqual(held("fp-1", "h1"));
    const lifetime = await valkey.client.pttl("it:idempotency:k1");
    expect(lifetime).toBeGreaterThan(86_000_000);
    expect(lifetime).toBeLessThanOrEqual(86_400_000);
    // The answer leaves the holder token out: another call sees only the fingerprint and the state.
    await expect(store().claim("k1", "fp-other", DAY, "h2")).resolves.toEqual({
      fingerprint: "fp-1",
      done: false,
    });
    expect(await stored("k1")).toEqual(held("fp-1", "h1"));
  });

  it("lets exactly one of many racing calls hold a key", async () => {
    const answers = await Promise.all(
      Array.from({ length: 16 }, (_, index) => store().claim("k2", "fp", DAY, `h${index}`)),
    );
    expect(answers.filter((answer) => answer === undefined)).toHaveLength(1);
    expect(answers.filter((answer) => answer !== undefined)).toHaveLength(15);
  });

  it("completes the held key whole for the replay window", async () => {
    const instance = store();
    await instance.claim("k3", "fp", Duration.seconds(30), "h3");
    await instance.complete("k3", "fp", { orderId: "ord_1" }, DAY, "h3");
    expect(await stored("k3")).toEqual({
      fingerprint: "fp",
      done: true,
      output: { orderId: "ord_1" },
    });
    expect(await valkey.client.pttl("it:idempotency:k3")).toBeGreaterThan(86_000_000);
    await expect(store().claim("k3", "fp", DAY, "h3b")).resolves.toEqual({
      fingerprint: "fp",
      done: true,
      output: { orderId: "ord_1" },
    });
  });

  it("stores an absent output as null", async () => {
    const instance = store();
    await instance.claim("k4", "fp", DAY, "h4");
    await instance.complete("k4", "fp", undefined, DAY, "h4");
    expect(await stored("k4")).toEqual({ fingerprint: "fp", done: true, output: null });
  });

  it("lands a late completion on a key whose lease lapsed with nobody holding it", async () => {
    const instance = store();
    await instance.claim("k5", "fp", Duration.parse("50ms"), "h5");
    await sleep(150);
    await instance.complete("k5", "fp", { late: true }, DAY, "h5");
    expect(await stored("k5")).toEqual({ fingerprint: "fp", done: true, output: { late: true } });
  });

  it("writes nothing on complete or extend over another call's claim", async () => {
    await store().claim("k6", "fp", DAY, "h6");
    await store().complete("k6", "fp", { stolen: true }, DAY, "h6-other");
    expect(await stored("k6")).toEqual(held("fp", "h6"));
    await expect(store().extend("k6", "fp", DAY, "h6-other")).resolves.toBe(false);
    expect(await stored("k6")).toEqual(held("fp", "h6"));
  });

  it("extends its own claim to the replay window", async () => {
    const instance = store();
    await instance.claim("k11", "fp", Duration.seconds(30), "h11");
    await expect(instance.extend("k11", "fp", DAY, "h11")).resolves.toBe(true);
    expect(await stored("k11")).toEqual(held("fp", "h11"));
    expect(await valkey.client.pttl("it:idempotency:k11")).toBeGreaterThan(86_000_000);
  });

  it("writes a refusal with a fresh lifetime, claimed or not, and a later claim reads it", async () => {
    const refusal = {
      kind: ErrorKind.Conflict,
      code: "out_of_stock",
      category: "conflict",
      retryable: false,
    } as const;
    const instance = store();
    await instance.claim("k7", "fp", Duration.seconds(1), "h7");
    await instance.completeRefused("k7", "fp", refusal, DAY);
    await store().completeRefused("k8", "fp", refusal, DAY);
    for (const key of ["k7", "k8"]) {
      // oxlint-disable-next-line no-await-in-loop -- two keys checked in turn
      expect(await valkey.client.pttl(`it:idempotency:${key}`)).toBeGreaterThan(86_000_000);
      // oxlint-disable-next-line no-await-in-loop -- two keys checked in turn
      await expect(store().claim(key, "fp", DAY, "h-reader")).resolves.toEqual({
        fingerprint: "fp",
        done: true,
        refusal,
      });
    }
  });

  it("frees its own released key, and a lapsed one, for the next claim", async () => {
    const instance = store();
    await instance.claim("k9", "fp", DAY, "h9");
    await instance.release("k9", "h9");
    expect(await valkey.client.exists("it:idempotency:k9")).toBe(0);
    await expect(store().claim("k9", "fp-2", DAY, "h9b")).resolves.toBeUndefined();
    await store().claim("k10", "fp", Duration.parse("50ms"), "h10");
    await sleep(150);
    await expect(store().claim("k10", "fp-2", DAY, "h10b")).resolves.toBeUndefined();
    expect(await stored("k10")).toEqual(held("fp-2", "h10b"));
  });

  it("never releases another call's claim or a done record", async () => {
    await store().claim("k12", "fp", DAY, "h12");
    await store().release("k12", "h12-other");
    expect(await stored("k12")).toEqual(held("fp", "h12"));
    const instance = store();
    await instance.claim("k13", "fp", DAY, "h13");
    await instance.complete("k13", "fp", { orderId: "ord_2" }, DAY, "h13");
    await instance.release("k13", "h13");
    expect(await stored("k13")).toEqual({
      fingerprint: "fp",
      done: true,
      output: { orderId: "ord_2" },
    });
  });
});
