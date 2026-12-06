/**
 * Stackra file contract:
 * Purpose: unit tests of `HmacRealtimeTokenSealDriver`: it is the `RealtimeTokenSeal` port; a sealed token opens to
 *          its claims under the same key, in another instance too; an altered payload or MAC, another key, a token
 *          without a MAC, a MAC of the wrong length (multi-byte characters included), a payload that is not JSON and
 *          well-signed claims of the wrong shape do not open; a key under 32 characters fails the boot without
 *          showing the key; a `realtime.driver` other than `durable_object` fails the boot; and the RealtimeHub and
 *          RealtimeRooms tokens it seals open as channel and room claims.
 * Boundary: test only; `node:crypto` runs in Node as in workerd under `nodejs_compat`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 8).
 */
import { createHmac } from "node:crypto";

import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import { LocalRealtimeFanoutDriver } from "#core/drivers/local-realtime-fanout.driver";
import { RealtimeHub } from "#core/services/realtime-hub.service";
import { RealtimeRooms } from "#core/services/realtime-rooms.service";
import { HmacRealtimeTokenSealDriver } from "#worker/drivers/hmac-realtime-token-seal.driver";

/** A test key of 40 characters, built so no secret scanner reads it as one. */
const KEY = "k".repeat(40);

/** A Workers config (`durable_object` with `hmac`) whose REALTIME_TOKEN_KEY secret is `key`. */
function configOf(
  key: string,
  driver: RealtimeConfig["driver"] = "durable_object",
): RealtimeConfig {
  return buildConfig(RealtimeConfig, {
    values: { driver, tokenSeal: "hmac" },
    secrets: new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "REALTIME_TOKEN_KEY" ? key : undefined;
      }
    })(),
  });
}

const CLAIMS: RealtimeTokenClaims = {
  kind: "channel",
  id: "tok_1",
  expiresAt: 1_800_000_000_000,
  session: {
    principalId: "usr_1",
    scopeId: "ten_1",
    realm: Realm.Staff,
    permissions: ["a.b.read"],
  },
};

describe("HmacRealtimeTokenSealDriver", () => {
  it("is the token seal port and opens what it sealed, in another instance too", () => {
    const seal = new HmacRealtimeTokenSealDriver(configOf(KEY));
    expect(seal).toBeInstanceOf(RealtimeTokenSeal);
    const token = seal.seal(CLAIMS);
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/);
    expect(new HmacRealtimeTokenSealDriver(configOf(KEY)).open(token)).toEqual(CLAIMS);
  });

  it("refuses an altered, foreign or malformed token", () => {
    const seal = new HmacRealtimeTokenSealDriver(configOf(KEY));
    const token = seal.seal(CLAIMS);
    const [payload, mac] = token.split(".") as [string, string];
    const altered = Buffer.from(JSON.stringify({ ...CLAIMS, id: "tok_2" })).toString("base64url");
    const flipped = `${mac.slice(0, -1)}${mac.endsWith("A") ? "B" : "A"}`;
    for (const bad of [
      `${altered}.${mac}`,
      `${payload}.${flipped}`,
      payload,
      `.${mac}`,
      `${payload}.${mac.slice(1)}`,
      `${payload}.${"é".repeat(43)}`,
      "",
    ])
      expect(seal.open(bad)).toBeUndefined();
    expect(new HmacRealtimeTokenSealDriver(configOf(`${KEY}-other`)).open(token)).toBeUndefined();
  });

  it("refuses a well-signed payload that is not JSON claims", () => {
    const seal = new HmacRealtimeTokenSealDriver(configOf(KEY));
    const signed = (text: string): string => {
      const payload = Buffer.from(text).toString("base64url");
      const mac = createHmac("sha256", KEY)
        .update("stackra.realtime.token.v1.")
        .update(payload)
        .digest("base64url");
      return `${payload}.${mac}`;
    };
    expect(seal.open(signed("not json"))).toBeUndefined();
    expect(seal.open(signed(JSON.stringify({ kind: "channel" })))).toBeUndefined();
    expect(seal.open(signed(JSON.stringify(CLAIMS)))).toEqual(CLAIMS);
  });

  it("fails the boot on a short key without showing it", () => {
    expect(() => new HmacRealtimeTokenSealDriver(configOf("short-key"))).toThrow(TypeError);
    expect(() => new HmacRealtimeTokenSealDriver(configOf("short-key"))).toThrow(
      /REALTIME_TOKEN_KEY/,
    );
    expect(() => new HmacRealtimeTokenSealDriver(configOf("short-key"))).not.toThrow(/short-key/);
  });

  it("fails the boot beside a driver that cannot redeem a sealed token", () => {
    for (const driver of ["memory", "sse", "websocket"] as const)
      expect(() => new HmacRealtimeTokenSealDriver(configOf(KEY, driver))).toThrow(
        /realtime\.driver is "[a-z_]+": only the durable_object driver redeems sealed tokens/,
      );
  });

  it("seals the hubs' channel and room tokens", () => {
    const config = configOf(KEY);
    const seal = new HmacRealtimeTokenSealDriver(config);
    const channel = seal.open(new RealtimeHub(config, seal).issueToken(CLAIMS.session).token);
    expect(channel).toMatchObject({ kind: "channel", session: CLAIMS.session });
    const rooms = new RealtimeRooms(config, new LocalRealtimeFanoutDriver(), seal);
    const room = seal.open(
      rooms.issueToken({ session: CLAIMS.session, document: "pag_1", mayEdit: true }).token,
    );
    expect(room).toMatchObject({ kind: "room", document: "pag_1", mayEdit: true });
  });
});
