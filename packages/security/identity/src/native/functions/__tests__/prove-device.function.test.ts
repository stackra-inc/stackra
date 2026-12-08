/**
 * Stackra file contract:
 * Purpose: unit tests of `proveDevice` (STA-3682): on iOS it attests and registers a key once, then asserts over the
 *          bound payload; it replaces a key the phone lost once; on Android it asks Play Integrity for the payload's
 *          hash; it answers `null` on a simulator, without a Cloud project, on any failure and after the time limit.
 * Boundary: test only; the device calls and the server are fakes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682.
 */
import { describe, expect, it } from "@stackra/testing";

import { deviceProofPayload } from "#core/functions/device-proof-payload.function";
import { proveDevice } from "#native/functions/prove-device.function";
import type { DeviceIntegrity } from "#native/types/device-integrity.type";
import type { DeviceProofServer } from "#native/types/device-proof-server.type";

/** A fake device on `platform`, with `overrides` over its calls. */
function device(platform: string, overrides: Partial<DeviceIntegrity> = {}) {
  let kept: string | null = null;
  const calls: string[] = [];
  const integrity: DeviceIntegrity = {
    platform,
    isDevice: true,
    isAppAttestSupported: true,
    generateKey: async () => {
      calls.push("generateKey");
      return "key-1";
    },
    attestKey: async () => "attestation",
    generateAssertion: async (_key, payload) => `signed:${payload}`,
    prepareIntegrity: async () => undefined,
    requestIntegrityToken: async (hash) => `token:${hash}`,
    readKeyId: async () => kept,
    writeKeyId: async (keyId) => {
      kept = keyId;
    },
    clearKeyId: async () => {
      kept = null;
    },
    ...overrides,
  };
  return { integrity, calls };
}

/** A fake server handing out numbered challenges. */
function server(project: string | null = "123456789"): DeviceProofServer & {
  readonly registered: () => number;
} {
  let count = 0;
  let registered = 0;
  return {
    registered: () => registered,
    challenge: async () => {
      count += 1;
      return { challenge: `c${count}`, playIntegrityProject: project };
    },
    registerKey: async () => {
      registered += 1;
      return true;
    },
  };
}

describe("proveDevice", () => {
  it("attests a key once on iOS, then asserts over the bound payload", async () => {
    const { integrity, calls } = device("ios");
    const api = server();
    const first = JSON.parse(
      (await proveDevice({ integrity, server: api, subject: "Rana@Acme.Example" })) ?? "",
    );
    expect(first).toEqual({
      platform: "ios",
      challenge: "c2",
      keyId: "key-1",
      assertion: `signed:${deviceProofPayload("stackra-device-proof", "c2", "rana@acme.example")}`,
    });
    await proveDevice({ integrity, server: api, subject: "rana@acme.example" });
    expect([calls.length, api.registered()]).toEqual([1, 1]);
  });

  it("replaces a key the phone lost, once", async () => {
    let fails = 1;
    const { integrity, calls } = device("ios", {
      generateAssertion: async (_key, payload) => {
        if (fails > 0) {
          fails -= 1;
          throw new Error("key gone");
        }
        return `signed:${payload}`;
      },
    });
    expect(
      await proveDevice({ integrity, server: server(), subject: "a@acme.example" }),
    ).not.toBeNull();
    expect(calls).toEqual(["generateKey", "generateKey"]);
  });

  it("asks Play Integrity for the payload's hash on Android", async () => {
    const { integrity } = device("android");
    const proof = JSON.parse(
      (await proveDevice({ integrity, server: server(), subject: "a@acme.example" })) ?? "",
    );
    expect(proof.platform).toBe("android");
    expect(proof.token).toMatch(/^token:[A-Za-z0-9_-]{43}$/);
  });

  it("answers null on a simulator, without a Cloud project, on failure and past the time limit", async () => {
    expect(
      await proveDevice({
        integrity: { ...device("ios").integrity, isDevice: false },
        server: server(),
        subject: "a",
      }),
    ).toBeNull();
    expect(
      await proveDevice({
        integrity: device("android").integrity,
        server: server(null),
        subject: "a",
      }),
    ).toBeNull();
    const broken = device("ios", {
      generateKey: async () => {
        throw new Error("no");
      },
    }).integrity;
    expect(await proveDevice({ integrity: broken, server: server(), subject: "a" })).toBeNull();
    const slow = device("ios", { generateKey: () => new Promise<string>(() => {}) }).integrity;
    expect(
      await proveDevice({ integrity: slow, server: server(), subject: "a", timeoutMs: 5 }),
    ).toBeNull();
  });
});
