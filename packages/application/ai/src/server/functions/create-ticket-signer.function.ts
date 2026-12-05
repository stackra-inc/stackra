/**
 * Stackra file contract:
 * Purpose: `createTicketSigner(options, now)`, the sign-in ticket of ADR 0538's amendment: `mint` signs the caller and
 *          one thread (`null` for a new one) with an expiry 60 seconds out and a random nonce; `redeem` checks the
 *          signature, the expiry and the thread, then claims the nonce until the expiry plus a skew margin, so a ticket
 *          works once and a captured `hello` cannot be replayed even by a server whose clock runs behind. A key id
 *          (`kid`) lets a rotation keep verifying the previous key's tickets.
 * Boundary: Web Crypto HMAC SHA-256 only (isomorphic). A ticket is `v1.<payload>.<signature>`, both base64url; the
 *           payload is the caller, signed, not secret, and never logged. Any failure answers `undefined`, never why,
 *           so a probe learns nothing. The single-use claim is the host's `EdgeNonceStore.claim`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the sign-in ticket: 60 seconds, single use, one person and one thread).
 */
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { TicketOptions } from "#server/types/ticket-options.type";
import type { TicketSigner } from "#server/types/ticket-signer.type";

/** What a ticket signs. */
interface TicketPayload {
  /** The caller. */
  readonly c: AssistantCaller;
  /** The thread, `null` for a new one. */
  readonly t: string | null;
  /** The expiry, in epoch milliseconds. */
  readonly e: number;
  /** The single-use nonce. */
  readonly n: string;
  /** The id of the signing key. */
  readonly k?: string;
}

/** How long a claimed nonce outlives the ticket's expiry, in seconds, to cover clock skew between servers. */
const SKEW_SECONDS = 120;

/** base64url of `bytes`, unpadded. */
function encode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** The bytes of base64url `text`; throws on anything else. */
function decode(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[\w-]*$/.test(text)) throw new TypeError("not base64url");
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
}

/**
 * A ticket signer over `options.key` and `options.claim`.
 *
 * @example
 * const tickets = createTicketSigner({ key, claim: (n, ttl) => nonces.claim(n, ttl) }, () => clock.now());
 * const ticket = await tickets.mint(caller, threadId); // served by the host's own endpoint
 */
export function createTicketSigner(options: TicketOptions, now: () => Date): TicketSigner {
  const seconds = ASSISTANT_WIRE_LIMITS.ticketSeconds;
  const keys = new Map<string, CryptoKey>([
    ...(options.previous ?? []).map((each) => [each.kid, each.key] as const),
    [options.kid ?? "", options.key],
  ]);
  const sign = async (body: string): Promise<string> =>
    encode(
      new Uint8Array(
        await globalThis.crypto.subtle.sign("HMAC", options.key, new TextEncoder().encode(body)),
      ),
    );
  return {
    async mint(caller, threadId) {
      const nonce = encode(globalThis.crypto.getRandomValues(new Uint8Array(18)));
      const payload: TicketPayload = {
        c: caller,
        t: threadId,
        e: now().getTime() + seconds * 1000,
        n: nonce,
        ...(options.kid === undefined ? {} : { k: options.kid }),
      };
      const body = `v1.${encode(new TextEncoder().encode(JSON.stringify(payload)))}`;
      return `${body}.${await sign(body)}`;
    },
    async redeem(ticket, threadId) {
      try {
        if (ticket.length > ASSISTANT_WIRE_LIMITS.ticketLength) return undefined;
        const [version, payloadText, signature, ...rest] = ticket.split(".");
        if (version !== "v1" || payloadText === undefined || signature === undefined)
          return undefined;
        if (rest.length > 0) return undefined;
        // The key id is read before the signature is checked only to choose the key; nothing else is trusted yet.
        const claimed = JSON.parse(new TextDecoder().decode(decode(payloadText))) as TicketPayload;
        const key = keys.get(claimed.k ?? "");
        if (key === undefined) return undefined;
        const isValid = await globalThis.crypto.subtle.verify(
          "HMAC",
          key,
          decode(signature),
          new TextEncoder().encode(`v1.${payloadText}`),
        );
        if (!isValid) return undefined;
        const payload = JSON.parse(new TextDecoder().decode(decode(payloadText))) as TicketPayload;
        if (typeof payload.e !== "number" || payload.e <= now().getTime()) return undefined;
        if (payload.t !== threadId) return undefined;
        // Claimed last: a ticket for the wrong thread or a forged one never burns a real nonce.
        const ttl = Math.ceil((payload.e - now().getTime()) / 1000) + SKEW_SECONDS;
        if (!(await options.claim(`assistant-ticket:${payload.n}`, ttl))) return undefined;
        return payload.c;
      } catch {
        return undefined;
      }
    },
  };
}
