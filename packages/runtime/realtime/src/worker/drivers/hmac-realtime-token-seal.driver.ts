/**
 * Stackra file contract:
 * Purpose: the `hmac` driver of the `RealtimeTokenSeal` port (`realtime.tokenSeal: hmac`), for the Workers target: it
 *          seals a token's claims into the token itself, `<base64url JSON>.<base64url HMAC-SHA256>`, keyed with the
 *          `REALTIME_TOKEN_KEY` secret (`realtime.tokenKey`), so the isolate that issued a subscribe or room token
 *          need not be the one that redeems it: `routeRealtimeUpgrade` opens it in any isolate and the room object
 *          redeems its id once.
 * Boundary: synchronous, because `issueToken` is: it uses `node:crypto` (`createHmac`, `timingSafeEqual`), which
 *           workerd provides under `nodejs_compat` (ADR 0542 decision 5 allows the `nodejs_compat` set). The MAC
 *           covers a fixed domain prefix and the payload; the comparison is constant time. `open` checks integrity
 *           and shape, not expiry. A key shorter than 32 characters fails the boot with a `TypeError` naming the
 *           secret, never its value. Only the `durable_object` driver's room objects redeem a sealed token (the engine
 *           drivers redeem from `RealtimeHub`'s map, which a sealed token never enters), so any other
 *           `realtime.driver` fails the boot too, instead of refusing every connect with 4401. Neither the key nor a
 *           token is ever logged.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4, 5 and 8); ADR 0225 (decision 1: one-time, short-lived tokens).
 */
import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";

import { Driver } from "@stackra/container";

import type { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import { isRealtimeTokenClaims } from "#core/functions/is-realtime-token-claims.function";

/** The shortest key accepted: 32 characters, at least 128 bits for a random alphanumeric key. */
const MIN_KEY_LENGTH = 32;

/** The domain the MAC covers before the payload, so a MAC made for another purpose with the same key never fits. */
const DOMAIN = "stackra.realtime.token.v1.";

/** The length of a base64url HMAC-SHA256 (32 bytes, no padding). */
const MAC_LENGTH = 43;

/**
 * Seals realtime tokens with HMAC-SHA256.
 *
 * @example
 * // runway.yaml, a Workers environment; REALTIME_TOKEN_KEY is a Worker secret
 * config: { realtime: { driver: durable_object, tokenSeal: hmac } }
 */
export class HmacRealtimeTokenSealDriver extends Driver(RealtimeTokenSeal) {
  /** The key, from the `REALTIME_TOKEN_KEY` secret. */
  private readonly key: string;

  /**
   * @param config - `realtime.tokenKey` holds the key.
   * @throws TypeError when `realtime.driver` is not `durable_object`, or the key is shorter than 32 characters.
   */
  constructor(config: RealtimeConfig) {
    super();
    if (config.driver !== "durable_object")
      throw new TypeError(
        `realtime.tokenSeal is "hmac" but realtime.driver is "${config.driver}": only the durable_object driver redeems sealed tokens, so set realtime.tokenSeal to "process" or realtime.driver to "durable_object"`,
      );
    if (config.tokenKey.length < MIN_KEY_LENGTH)
      throw new TypeError(
        `realtime.tokenSeal is "hmac" but the REALTIME_TOKEN_KEY secret (realtime.tokenKey) is shorter than ${MIN_KEY_LENGTH} characters`,
      );
    this.key = config.tokenKey;
  }

  /** Seals `claims`: their JSON, base64url, a dot and its MAC. */
  seal(claims: RealtimeTokenClaims): string {
    const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
    return `${payload}.${this.mac(payload)}`;
  }

  /** Opens `token` when its MAC matches and its claims are well formed; otherwise `undefined`. */
  open(token: string): RealtimeTokenClaims | undefined {
    const dot = token.lastIndexOf(".");
    if (dot <= 0) return undefined;
    const payload = token.slice(0, dot);
    const given = Buffer.from(token.slice(dot + 1), "utf8");
    // A length check first: `timingSafeEqual` throws on buffers of different lengths.
    if (given.length !== MAC_LENGTH) return undefined;
    if (!timingSafeEqual(Buffer.from(this.mac(payload), "utf8"), given)) return undefined;
    let claims: unknown;
    try {
      claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    } catch {
      return undefined;
    }
    return isRealtimeTokenClaims(claims) ? claims : undefined;
  }

  /** The base64url MAC of `payload` under the domain prefix. */
  private mac(payload: string): string {
    return createHmac("sha256", this.key).update(DOMAIN).update(payload).digest("base64url");
  }
}
