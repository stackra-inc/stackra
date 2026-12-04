/**
 * Stackra file contract:
 * Purpose: `devSignInCodes(options)`, the one-time codes `stackra dev` opens the console with: `issue()` makes a code
 *          (none under `--tunnel` or outside `dev`), `exchange(code, remote)` trades it once for a dev token minted for
 *          the seeded dev user, only from a loopback address, before it expires, and never under `--tunnel` or outside
 *          `dev`. `consoleSignInUrl` puts a code into the console URL; `devSignInRoute` serves the exchange.
 * Boundary: pure apart from the random code; minting is the caller's (`mintDevToken` with the workspace's dev issuer,
 *           as `stackra dev token` does). Codes live in memory for one run. A refused exchange never spends a code, so a
 *           remote probe cannot burn the developer's code; a used or expired one answers 403 as an unknown one does.
 *           `remote` must be the socket's address (`devSignInRoute` passes `socket.remoteAddress`), never a header.
 *           Nothing here logs a code.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 5: one-time code on the loopback address only, never under `--tunnel`);
 *                     ADR 0206 (dev sign-in, amendment of 2026-11-26); the console line's `DEV_SIGN_IN`.
 */
import { randomBytes } from "node:crypto";

/** The addresses a loopback caller arrives from (IPv4, IPv6 and IPv4-mapped IPv6). */
const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** What an exchange answers: the token, or the HTTP status and the reason. */
type Exchange =
  | { readonly status: 200; readonly token: string }
  | { readonly status: 400 | 403; readonly error: string };

/**
 * The one-time codes of one `stackra dev` run.
 *
 * @param options.mint - mints a dev token for the seeded dev user.
 * @param options.tunnel - `--tunnel` is on: no code is issued or exchanged (the console is reachable from outside).
 * @param options.dev - the one environment reader answers `dev` (`readsAsDev`); otherwise nothing is issued or
 *        exchanged.
 * @param options.now - the clock, in milliseconds; `Date.now` when absent.
 * @param options.ttlMs - how long a code lives; five minutes when absent.
 * @example
 * const codes = devSignInCodes({ mint, tunnel: false, dev: readsAsDev(process.env) });
 * io.out(`console: ${consoleSignInUrl("http://127.0.0.1:3710/", codes.issue())}\n`);
 */
export function devSignInCodes(options: {
  readonly mint: () => Promise<string>;
  readonly tunnel: boolean;
  readonly dev: boolean;
  readonly now?: () => number;
  readonly ttlMs?: number;
}): {
  readonly issue: () => string | undefined;
  readonly exchange: (code: unknown, remote: string | undefined) => Promise<Exchange>;
} {
  const now = options.now ?? Date.now;
  const ttl = options.ttlMs ?? 5 * 60_000;
  // Each live code with the time it stops working.
  const live = new Map<string, number>();
  // Under `--tunnel` or outside `dev` the sign-in does not exist: nothing is issued and nothing is exchanged.
  const off = options.tunnel || !options.dev;
  return {
    issue: () => {
      if (off) return undefined;
      // 32 random bytes: a code cannot be guessed in the minutes it lives.
      const code = randomBytes(32).toString("base64url");
      live.set(code, now() + ttl);
      return code;
    },
    exchange: async (code, remote) => {
      if (off)
        return { status: 403, error: "dev sign-in is off (--tunnel, or not the dev environment)" };
      if (typeof code !== "string" || code === "") return { status: 400, error: "send { code }" };
      // Checked before the code is looked at, so a caller from elsewhere learns nothing and spends nothing.
      if (remote === undefined || !LOOPBACK.has(remote))
        return { status: 403, error: "dev sign-in answers the loopback address only" };
      const expires = live.get(code);
      if (expires === undefined || expires < now()) {
        live.delete(code);
        return { status: 403, error: "unknown, used or expired code" };
      }
      live.delete(code);
      return { status: 200, token: await options.mint() };
    },
  };
}
