/**
 * Stackra file contract:
 * Purpose: unit tests of `devSignInRoute` on a real loopback server: a code posted from loopback signs in once; the
 *          caller is the socket's address, so a forged `X-Forwarded-For` claiming loopback from a remote socket is
 *          refused and one claiming a remote address from loopback changes nothing; a `Host` that is not a loopback
 *          name is refused (rebinding); other paths are declined; and no code or token reaches any log.
 * Boundary: test only; a server on 127.0.0.1 with an ephemeral port, a stand-in minter, and a fake request for the
 *           remote socket (a test cannot connect from a non-loopback address).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (decision 5).
 */
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { Readable } from "node:stream";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { devSignInCodes } from "#node/dev-surface/functions/dev-sign-in-codes.function";
import { devSignInRoute } from "#node/dev-surface/functions/dev-sign-in-route.function";

const TOKEN = "dev-token-for-the-test";
let server: Server;
let base: string;
let codes: ReturnType<typeof devSignInCodes>;

beforeEach(async () => {
  codes = devSignInCodes({ mint: async () => TOKEN, tunnel: false, dev: true });
  const route = devSignInRoute(codes);
  server = createServer((incoming, response) => {
    void route(incoming, response).then((handled) => {
      if (!handled) response.writeHead(404).end();
    });
  });
  await new Promise<void>((settle) => {
    server.listen(0, "127.0.0.1", () => settle());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise<void>((settle) => {
    server.close(() => settle());
  });
});

/** Posts `{ code }` to the route with `headers`. */
const post = (code: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}/__stackra/dev/sign-in`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ code }),
  });

/** A request as the route sees it from a socket at `remote`, carrying `headers` and `body`. */
function fake(remote: string, headers: Record<string, string>, body: string): IncomingMessage {
  return Object.assign(Readable.from([Buffer.from(body)]), {
    url: "/__stackra/dev/sign-in",
    method: "POST",
    headers,
    socket: { remoteAddress: remote },
  }) as unknown as IncomingMessage;
}

/** A response that records its status and body. */
function recorder(): { response: ServerResponse; status: () => number; body: () => string } {
  let status = 0;
  let body = "";
  const response = {
    writeHead(code: number) {
      status = code;
      return response;
    },
    end(text?: string) {
      body = text ?? "";
      return response;
    },
  };
  return {
    response: response as unknown as ServerResponse,
    status: () => status,
    body: () => body,
  };
}

describe("devSignInRoute", () => {
  it("signs in once from loopback, and a forged remote X-Forwarded-For changes nothing", async () => {
    const code = codes.issue() ?? "";
    const first = await post(code, { "x-forwarded-for": "203.0.113.5" });
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(await first.json()).toEqual({ token: TOKEN });
    expect((await post(code)).status).toBe(403);
  });

  it("judges the socket's address, never X-Forwarded-For: a remote socket claiming loopback is refused", async () => {
    const code = codes.issue() ?? "";
    const { response, status, body } = recorder();
    const handled = await devSignInRoute(codes)(
      fake(
        "203.0.113.5",
        { host: "127.0.0.1:3710", "x-forwarded-for": "127.0.0.1" },
        JSON.stringify({ code }),
      ),
      response,
    );
    expect(handled).toBe(true);
    expect(status()).toBe(403);
    expect(body()).not.toContain(TOKEN);
    // The refusal did not spend the code: the developer's own browser still signs in.
    expect((await post(code)).status).toBe(200);
  });

  it("refuses a Host that is not a loopback name, so a rebinding page cannot reach it", async () => {
    const code = codes.issue() ?? "";
    const { response, status } = recorder();
    // A loopback socket (the browser on this machine) but a page served from another name that resolves here.
    await devSignInRoute(codes)(
      fake("127.0.0.1", { host: "evil.example.test:3710" }, JSON.stringify({ code })),
      response,
    );
    expect(status()).toBe(403);
    expect((await post(code)).status).toBe(200);
  });

  it("answers only its path and POST", async () => {
    expect((await fetch(`${base}/anything`)).status).toBe(404);
    expect((await fetch(`${base}/__stackra/dev/sign-in`)).status).toBe(405);
  });

  it("logs neither the code nor the token", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    );
    const out = vi.spyOn(process.stdout, "write");
    const err = vi.spyOn(process.stderr, "write");
    const code = codes.issue() ?? "";
    await post(code);
    await post("wrong");
    const written = [...spies, out, err]
      .flatMap((spy) => spy.mock.calls.flat().map(String))
      .join("\n");
    expect(written).not.toContain(code);
    expect(written).not.toContain(TOKEN);
  });
});
