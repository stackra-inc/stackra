/**
 * Stackra file contract:
 * Purpose: unit tests of the keyed audit chains (STA-3977 F1): `chainKeyOf` and `chainKeyRingOf` build stable,
 *          secret-free key ids and refuse a short key; `chainDigest` keeps the plain SHA-256 of an unkeyed link byte
 *          for byte and binds the key id into a keyed one; the chain verifiers accept a keyed chain only with its key,
 *          accept links signed before a rotation through the previous keys, and treat a plain link after a keyed one
 *          as a break.
 * Boundary: test only; pure functions over Web Crypto, no store.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0212 (decision 3, amendment of 2026-12-09); STA-3977.
 */
import type { AuditEntry } from "@stackra/actions/contracts";
import { ActorKind, ApiArea } from "@stackra/contracts";
import { canonicalHash } from "@stackra/support";
import { describe, expect, it } from "@stackra/testing";

import type { AuditLink } from "#contracts/types/audit-link.type";
import { chainDigest } from "#core/functions/chain-digest.function";
import { chainKeyOf } from "#core/functions/chain-key-of.function";
import { chainKeyRingOf } from "#core/functions/chain-key-ring-of.function";
import { findAuditChainBreak } from "#core/functions/find-audit-chain-break.function";
import { linkAuditEntry } from "#core/functions/link-audit-entry.function";

/** Two 43-character keys, as runway's hmac-key format makes. */
const KEY_A = "a".repeat(43);
const KEY_B = "b".repeat(43);

/** The entry of call `callId`. */
const entryOf = (callId: string): AuditEntry => ({
  call: {
    callId,
    type: class {},
    kind: "action",
    key: "orders.order.create@1",
    actor: { kind: ActorKind.Service, id: "svc_commerce", scopeId: "scp_acme" },
    area: ApiArea.App,
  },
  at: new Date("2026-12-09T09:00:00Z"),
  outcome: "ok",
  fields: {},
});

/** A chain of `count` links, each signed with the key of the same index in `keys` (undefined for plain). */
async function chainOf(keys: readonly (string | undefined)[]): Promise<AuditLink[]> {
  const links: AuditLink[] = [];
  for (const [index, secret] of keys.entries()) {
    const key = secret === undefined ? undefined : await chainKeyOf(secret);
    links.push(await linkAuditEntry(entryOf(`call_${index + 1}`), links.at(-1), key));
  }
  return links;
}

describe("chainKeyOf and chainKeyRingOf", () => {
  it("names a key by a stable id that is not a plain hash of the secret", async () => {
    const key = await chainKeyOf(KEY_A);
    expect(key?.id).toMatch(/^k[0-9a-f]{16}$/);
    expect((await chainKeyOf(KEY_A))?.id).toBe(key?.id);
    expect((await chainKeyOf(KEY_B))?.id).not.toBe(key?.id);
    expect((await canonicalHash(KEY_A)).startsWith(key?.id.slice(1) ?? "")).toBe(false);
  });

  it("is empty for an empty secret and refuses a short one", async () => {
    await expect(chainKeyOf("")).resolves.toBeUndefined();
    await expect(chainKeyOf("short")).rejects.toBeInstanceOf(RangeError);
    const ring = await chainKeyRingOf("", "");
    expect(ring.current).toBeUndefined();
    expect(ring.byId.size).toBe(0);
  });

  it("signs with the current key and verifies with every previous one", async () => {
    const ring = await chainKeyRingOf(KEY_B, `${KEY_A}, `);
    const a = await chainKeyOf(KEY_A);
    expect(ring.current?.id).toBe((await chainKeyOf(KEY_B))?.id);
    expect([...ring.byId.keys()].toSorted()).toEqual([ring.current?.id, a?.id].toSorted());
  });
});

describe("chainDigest", () => {
  it("keeps the plain SHA-256 of an unkeyed link and signs a keyed one with its id bound in", async () => {
    const parts = ["0".repeat(64), 1, "call_1"];
    await expect(chainDigest(parts)).resolves.toBe(await canonicalHash(parts));
    const key = await chainKeyOf(KEY_A);
    const signed = await chainDigest(parts, key);
    expect(signed).toMatch(/^[0-9a-f]{64}$/);
    expect(signed).not.toBe(await canonicalHash(parts));
    expect(signed).not.toBe(await chainDigest(parts, await chainKeyOf(KEY_B)));
  });
});

describe("keyed chain verification", () => {
  it("verifies a keyed chain only with its key", async () => {
    const links = await chainOf([KEY_A, KEY_A, KEY_A]);
    const ring = await chainKeyRingOf(KEY_A);
    await expect(findAuditChainBreak(links, ring.byId)).resolves.toBeUndefined();
    await expect(findAuditChainBreak(links)).resolves.toBe(1);
    await expect(findAuditChainBreak(links, (await chainKeyRingOf(KEY_B)).byId)).resolves.toBe(1);
  });

  it("verifies a chain across a rotation and from plain links into keyed ones", async () => {
    const links = await chainOf([undefined, KEY_A, KEY_B]);
    const ring = await chainKeyRingOf(KEY_B, KEY_A);
    await expect(findAuditChainBreak(links, ring.byId)).resolves.toBeUndefined();
    // dropping the previous key breaks the links it signed
    await expect(findAuditChainBreak(links, (await chainKeyRingOf(KEY_B)).byId)).resolves.toBe(2);
  });

  it("treats a plain link after a keyed one as a break, even when its own hash is right", async () => {
    const keyed = await chainOf([KEY_A]);
    const downgraded = await linkAuditEntry(entryOf("call_2"), keyed[0]);
    const ring = await chainKeyRingOf(KEY_A);
    await expect(findAuditChainBreak([...keyed, downgraded], ring.byId)).resolves.toBe(2);
  });

  it("catches an edited keyed link", async () => {
    const links = await chainOf([KEY_A, KEY_A]);
    const edited = [links[0], { ...links[1], outcome: "refused" as const }] as AuditLink[];
    await expect(findAuditChainBreak(edited, (await chainKeyRingOf(KEY_A)).byId)).resolves.toBe(2);
  });
});
