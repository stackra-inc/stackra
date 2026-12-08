/**
 * Stackra file contract:
 * Purpose: unit tests of `checkStoreInvite`, the invite flows' check: a Play invite turns verified when every package
 *          is releasable and stays invited with the missing ones otherwise; each releasable app is claimed at once,
 *          so a second scope can neither take an app the first reached on a partial check nor win a concurrent check;
 *          an app another scope holds is never verified; an invite verified before that reaches nothing turns revoked,
 *          even after a partial check; a refused Play key is the platform's error; an App Store invite is left alone
 *          until its key exists, a first key refusal only marks it and a second revokes it with the key reference kept
 *          for clean-up; another scope's invite and a revoked invite are not checked.
 * Boundary: test only; the store probe and the claims index are in-memory fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); tenancy rule; STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";
import { describe, expect, it } from "@stackra/testing";

import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import { checkStoreInvite } from "#core/functions/check-store-invite.function";
import { recordAppStoreKey } from "#core/functions/record-app-store-key.function";
import { revokeStoreInvite } from "#core/functions/revoke-store-invite.function";
import { storeInviteOf } from "#core/functions/store-invite-of.function";

import {
  APP_STORE_INVITE,
  AT,
  claimsOf,
  PLAY_INVITE,
  probeOf,
  PUBLISHER,
  SCOPE,
} from "./fixtures/store-invites.fixture";

const LATER = new Date("2026-12-09T09:00:00.000Z");
const LATEST = new Date("2026-12-10T09:00:00.000Z");
const KEYED = recordAppStoreKey(
  APP_STORE_INVITE,
  { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" },
  { scopeId: SCOPE },
);

/** Another scope's Play invite naming `apps`. */
const otherInvite = (apps: readonly string[]) =>
  storeInviteOf({
    store: MobileStore.GooglePlay,
    scopeId: "scp_other",
    inviteEmail: PUBLISHER,
    apps,
    addedBy: "usr_omar",
    at: AT,
  });

describe("checkStoreInvite", () => {
  it("verifies a Play invite once every package is releasable", async () => {
    const probe = probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" });
    const claims = claimsOf();
    const checked = await checkStoreInvite(PLAY_INVITE, { scopeId: SCOPE, probe, claims, at: AT });
    expect(probe.asked).toEqual(["com.acme.field", "com.acme.shop"]);
    expect(checked).toMatchObject({
      status: "verified",
      verifiedApps: ["com.acme.field", "com.acme.shop"],
      missingApps: [],
      checkedAt: AT.toISOString(),
      verifiedAt: AT.toISOString(),
    });
    expect(claims.held).toEqual({
      "google_play:com.acme.field": SCOPE,
      "google_play:com.acme.shop": SCOPE,
    });
  });

  it("keeps a Play invite invited, lists what is missing and already claims what it reached", async () => {
    const claims = claimsOf();
    const checked = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims,
      at: AT,
    });
    expect(checked).toMatchObject({
      status: "invited",
      verifiedApps: ["com.acme.field"],
      missingApps: ["com.acme.shop"],
    });
    // Another scope naming the same package later cannot take it, even when the store lets its account in.
    const stolen = await checkStoreInvite(otherInvite(["com.acme.field"]), {
      scopeId: "scp_other",
      probe: probeOf({ "com.acme.field": "granted" }),
      claims,
      at: LATER,
    });
    expect(stolen).toMatchObject({ status: "invited", claimedApps: ["com.acme.field"] });
  });

  it("lets only one of two concurrent checks verify an app", async () => {
    const claims = claimsOf();
    const probe = probeOf({ "com.acme.field": "granted" });
    const results = await Promise.all([
      checkStoreInvite(otherInvite(["com.acme.field"]), {
        scopeId: "scp_other",
        probe,
        claims,
        at: AT,
      }),
      checkStoreInvite(
        { ...PLAY_INVITE, apps: ["com.acme.field"] },
        { scopeId: SCOPE, probe, claims, at: AT },
      ),
    ]);
    expect(results.filter((invite) => invite.status === "verified")).toHaveLength(1);
  });

  it("never verifies a package another scope holds", async () => {
    const checked = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" }),
      claims: claimsOf({ "google_play:com.acme.shop": "scp_other" }),
      at: AT,
    });
    expect(checked).toMatchObject({
      status: "invited",
      verifiedApps: ["com.acme.field"],
      claimedApps: ["com.acme.shop"],
      missingApps: [],
    });
  });

  it("revokes an invite verified before that reaches nothing, even after a partial check", async () => {
    const claims = claimsOf();
    const granted = probeOf({ "com.acme.field": "granted", "com.acme.shop": "granted" });
    const verified = await checkStoreInvite(PLAY_INVITE, {
      scopeId: SCOPE,
      probe: granted,
      claims,
      at: AT,
    });
    const again = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: granted,
      claims,
      at: LATER,
    });
    expect(again.verifiedAt).toBe(AT.toISOString());
    const partial = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims,
      at: LATER,
    });
    expect(partial.status).toBe("invited");
    const removed = await checkStoreInvite(partial, {
      scopeId: SCOPE,
      probe: probeOf({}),
      claims,
      at: LATEST,
    });
    expect(removed).toMatchObject({
      status: "revoked",
      verifiedApps: [],
      revokedAt: LATEST.toISOString(),
    });
  });

  it("raises a refused Play publishing key as the platform's fault, not the member's", async () => {
    await expect(
      checkStoreInvite(PLAY_INVITE, {
        scopeId: SCOPE,
        probe: probeOf({ "com.acme.field": "refused" }),
        claims: claimsOf(),
        at: AT,
      }),
    ).rejects.toMatchObject({ reason: "publisher_key_refused", store: "google_play" });
  });

  it("leaves an App Store invite alone until its key exists", async () => {
    const probe = probeOf({ "com.acme.field": "granted" });
    const checked = await checkStoreInvite(APP_STORE_INVITE, {
      scopeId: SCOPE,
      probe,
      claims: claimsOf(),
      at: AT,
    });
    expect(probe.asked).toEqual([]);
    expect(checked).toBe(APP_STORE_INVITE);
  });

  it("verifies an App Store invite with its key; one refusal marks it, two revoke it and keep the key", async () => {
    const verified = await checkStoreInvite(KEYED, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: AT,
    });
    expect(verified).toMatchObject({ status: "verified", key: { keyId: "2X9R4HXF34" } });
    const refused = probeOf({ "com.acme.field": "refused" });
    const marked = await checkStoreInvite(verified, {
      scopeId: SCOPE,
      probe: refused,
      claims: claimsOf(),
      at: LATER,
    });
    expect(marked).toMatchObject({ status: "invited", keyRefusedAt: LATER.toISOString() });
    const healed = await checkStoreInvite(marked, {
      scopeId: SCOPE,
      probe: probeOf({ "com.acme.field": "granted" }),
      claims: claimsOf(),
      at: LATER,
    });
    expect(healed.status).toBe("verified");
    expect(healed.keyRefusedAt).toBeUndefined();
    const revoked = await checkStoreInvite(marked, {
      scopeId: SCOPE,
      probe: refused,
      claims: claimsOf(),
      at: LATEST,
    });
    expect(revoked).toMatchObject({ status: "revoked", key: { vaultName: "ASC_INDIVIDUAL_KEY" } });
  });

  it("refuses another scope's invite and leaves a revoked one alone", async () => {
    const probe = probeOf({ "com.acme.field": "granted" });
    await expect(
      checkStoreInvite(PLAY_INVITE, { scopeId: "scp_other", probe, claims: claimsOf(), at: AT }),
    ).rejects.toBeInstanceOf(StoreInviteRefusedError);
    const revoked = revokeStoreInvite(PLAY_INVITE, { scopeId: SCOPE, at: AT });
    expect(
      await checkStoreInvite(revoked, { scopeId: SCOPE, probe, claims: claimsOf(), at: LATER }),
    ).toBe(revoked);
    expect(probe.asked).toEqual([]);
  });
});
