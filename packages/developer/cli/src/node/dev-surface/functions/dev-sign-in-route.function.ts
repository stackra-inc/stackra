/**
 * Stackra file contract:
 * Purpose: `devSignInRoute(codes)`, the handler `stackra dev` puts in front of the console's local edge for
 *          `POST /__stackra/dev/sign-in`: it reads `{ code }`, refuses a request whose `Host` is not a loopback name
 *          (a rebinding page on another name), and exchanges the code with the socket's own remote address, so a
 *          forwarded-for header can never claim loopback. It answers `{ token }` or `{ error }`, never cached.
 * Boundary: answers its one path and declines every other (`false`), so the edge serves the rest. Reads at most
 *           4 KiB of body. Never logs the code or the token.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 5); the console line's `exchangeDevCode` (templates/console).
 */
import type { IncomingMessage, ServerResponse } from "node:http";

import { STACKRA_DEV_SIGN_IN } from "#node/dev-surface/constants/stackra-dev-sign-in.constant";
import type { devSignInCodes } from "#node/dev-surface/functions/dev-sign-in-codes.function";

/** The largest body read: a code is 43 characters. */
const MAX_BODY = 4096;

/** Writes `body` as JSON with `status`, never cached. */
function answer(response: ServerResponse, status: number, body: unknown): void {
  response
    .writeHead(status, { "content-type": "application/json", "cache-control": "no-store" })
    .end(JSON.stringify(body));
}

/** The host name of a `Host` header (`127.0.0.1:3710` → `127.0.0.1`, `[::1]:3710` → `[::1]`). */
function hostName(host: string | undefined): string {
  const value = (host ?? "").trim().toLowerCase();
  return value.startsWith("[")
    ? value.slice(0, value.indexOf("]") + 1)
    : (value.split(":")[0] ?? "");
}

/** The request body as text, or undefined when it is larger than `MAX_BODY`. */
async function bodyOf(incoming: IncomingMessage): Promise<string | undefined> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) return undefined;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * The sign-in route over `codes`.
 *
 * @example
 * await previewServe({ ...request, intercept: devSignInRoute(codes) });
 */
export function devSignInRoute(
  codes: ReturnType<typeof devSignInCodes>,
): (incoming: IncomingMessage, response: ServerResponse) => Promise<boolean> {
  return async (incoming, response) => {
    if (new URL(incoming.url ?? "/", "http://local").pathname !== STACKRA_DEV_SIGN_IN.path)
      return false;
    if (incoming.method !== "POST") {
      answer(response, 405, { error: "POST { code }" });
      return true;
    }
    if (
      !(STACKRA_DEV_SIGN_IN.hosts as readonly string[]).includes(hostName(incoming.headers.host))
    ) {
      answer(response, 403, { error: "dev sign-in answers a loopback host name only" });
      return true;
    }
    const text = await bodyOf(incoming);
    let code: unknown;
    try {
      code = text === undefined ? undefined : (JSON.parse(text) as { code?: unknown } | null)?.code;
    } catch {
      code = undefined;
    }
    // The socket's address, never X-Forwarded-For or any other header a page can set.
    const result = await codes.exchange(code, incoming.socket.remoteAddress);
    answer(
      response,
      result.status,
      result.status === 200 ? { token: result.token } : { error: result.error },
    );
    return true;
  };
}
