/**
 * Stackra file contract:
 * Purpose: unit tests of `StreamableHttpRemoteToolSourceDriver` over a fake MCP server: it opens one session
 *          (`initialize`, then `notifications/initialized`) and sends its id, the negotiated version and the resolved
 *          credentials on every later request, dropping a credential that names a protocol header; lists the granted
 *          tools across pages up to the page limit; calls a tool and reads its answer from JSON or from an event
 *          stream (CRLF lines, a server notification first); opens a forgotten session once more; lists nothing
 *          for an empty allow-list without fetching; and refuses an ungranted call and an egress-bound URL without
 *          fetching, an error status, a redirect (not followed), a JSON-RPC error (its code only), an answer that is
 *          not MCP, an oversize body (declared or streamed), a timeout (also of the default fetch, at exactly the policy's
 *          `timeoutMs`) and an unreachable host.
 * Boundary: test only; no network (the default-fetch test stubs the global `fetch`, which receives one `Request`, and
 *           uses fake timers).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0450 (decision 3); wave-3 plan Q14; STA-3540; MCP specification,
 *                     "Transports: Streamable HTTP" (2025-06-18); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RemoteToolSource } from "#contracts/ports/remote-tool-source.port";
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";
import { StreamableHttpRemoteToolSourceDriver } from "#core/drivers/streamable-http-remote-tool-source.driver";
import type { RemoteToolPolicy } from "#core/types/remote-tool-policy.type";

const POLICY: RemoteToolPolicy = {
  maxBytes: 4000,
  timeoutMs: 5000,
  maxPages: 3,
  protocolVersion: "2025-06-18",
  clientName: "StackraAgents",
  clientVersion: "1.0.0",
};

const SERVER: RemoteToolServer = {
  key: "conn_1",
  url: "https://mcp.example.com/mcp",
  allowTools: ["search", "issues_*"],
};

/** One request the fake server saw. */
interface Seen {
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: { readonly id?: number; readonly method: string; readonly params?: unknown };
}

/** A JSON answer to request `id`. */
function json(
  id: number | undefined,
  result: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
    headers: { "content-type": "application/json", ...headers },
  });
}

/** A fetch that fails as `AbortSignal.timeout` does when the time limit passes. */
async function timeout(): Promise<Response> {
  throw new DOMException("timed out", "TimeoutError");
}

/** A fetch that fails as an unreachable host does. */
async function down(): Promise<Response> {
  throw new TypeError("fetch failed");
}

/** A credentials resolver that answers one bearer header. */
async function bearer(): Promise<Record<string, string>> {
  return { authorization: "Bearer t" };
}

/**
 * A fake MCP server: `initialize` answers a session, `notifications/initialized` 202, any other method the handler's
 * answer. Records every request.
 */
function fakeServer(
  handle: (body: Seen["body"], seen: readonly Seen[]) => Response | Promise<Response>,
  { sessionId = "s-1" }: { sessionId?: string } = {},
): typeof fetch & { readonly seen: Seen[] } {
  const seen: Seen[] = [];
  const fetcher = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = JSON.parse(String(init?.body)) as Seen["body"];
    seen.push({ method: body.method, headers: init?.headers as Record<string, string>, body });
    if (body.method === "initialize")
      return json(
        body.id,
        {
          protocolVersion: "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: { name: "fake" },
        },
        { "mcp-session-id": sessionId },
      );
    if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
    return handle(body, seen);
  };
  return Object.assign(fetcher, { seen });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe(StreamableHttpRemoteToolSourceDriver, () => {
  it("opens one session and lists the granted tools across pages", async () => {
    const server = fakeServer((body) => {
      const cursor = (body.params as { cursor?: string }).cursor;
      return cursor === undefined
        ? json(body.id, {
            tools: [
              {
                name: "search",
                title: "Search",
                description: "Finds pages.",
                inputSchema: { type: "object", properties: { q: { type: "string" } } },
                annotations: { readOnlyHint: true },
              },
              { name: "delete_repo", inputSchema: { type: "object" } },
            ],
            nextCursor: "p2",
          })
        : json(body.id, { tools: [{ name: "issues_create" }] });
    });
    const remote = StreamableHttpRemoteToolSourceDriver.within(POLICY, {
      fetcher: server,
      credentials: async () => ({ authorization: "Bearer t0k3n" }),
    });
    expect(remote).toBeInstanceOf(RemoteToolSource);
    expect(await remote.tools(SERVER)).toEqual({
      ok: true,
      tools: [
        {
          server: "conn_1",
          name: "search",
          title: "Search",
          description: "Finds pages.",
          inputSchema: { type: "object", properties: { q: { type: "string" } } },
          readOnly: true,
        },
        {
          server: "conn_1",
          name: "issues_create",
          inputSchema: { type: "object" },
          readOnly: false,
        },
      ],
    });
    expect(server.seen.map((request) => request.method)).toEqual([
      "initialize",
      "notifications/initialized",
      "tools/list",
      "tools/list",
    ]);
    expect(server.seen[0]?.body.params).toEqual({
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "StackraAgents", version: "1.0.0" },
    });
    expect(server.seen[0]?.headers["mcp-session-id"]).toBeUndefined();
    expect(server.seen[3]?.headers).toEqual({
      authorization: "Bearer t0k3n",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-03-26",
      "mcp-session-id": "s-1",
    });
    expect(server.seen[3]?.body.params).toEqual({ cursor: "p2" });

    await remote.tools(SERVER);
    expect(server.seen.filter((request) => request.method === "initialize")).toHaveLength(1);
  });

  it("stops listing at the page limit", async () => {
    const server = fakeServer((body) =>
      json(body.id, { tools: [{ name: "search" }], nextCursor: "more" }),
    );
    const listed = await StreamableHttpRemoteToolSourceDriver.within(
      { ...POLICY, maxPages: 2 },
      { fetcher: server },
    ).tools(SERVER);
    expect(listed.ok && listed.tools).toHaveLength(2);
    expect(server.seen.filter((request) => request.method === "tools/list")).toHaveLength(2);
  });

  it("calls a tool and reads its answer from an event stream", async () => {
    const server = fakeServer((body) => {
      const events = [
        `event: message\r\ndata: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/progress", params: {} })}\r\n\r\n`,
        `data: ${JSON.stringify({
          jsonrpc: "2.0",
          id: body.id,
          result: {
            content: [{ type: "text", text: "made #7" }],
            structuredContent: { number: 7 },
          },
        })}\r\n\r\n`,
      ].join("");
      return new Response(events, { headers: { "content-type": "text/event-stream" } });
    });
    const remote = StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: server });
    expect(await remote.call(SERVER, "issues_create", { title: "Broken link" })).toEqual({
      ok: true,
      content: [{ type: "text", text: "made #7" }],
      structured: { number: 7 },
      isError: false,
    });
    expect(server.seen[2]?.body.params).toEqual({
      name: "issues_create",
      arguments: { title: "Broken link" },
    });
  });

  it("reads a tool's own failure as an answer", async () => {
    const server = fakeServer((body) =>
      json(body.id, { content: [{ type: "text", text: "no such repo" }], isError: true }),
    );
    expect(
      await StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: server }).call(
        SERVER,
        "search",
        {},
      ),
    ).toEqual({ ok: true, content: [{ type: "text", text: "no such repo" }], isError: true });
  });

  it("refuses an ungranted call and an egress-bound URL without fetching", async () => {
    const server = fakeServer(() => json(1, {}));
    const remote = StreamableHttpRemoteToolSourceDriver.within(
      { ...POLICY, allowHosts: ["mcp.example.com"] },
      { fetcher: server },
    );
    expect(await remote.call(SERVER, "delete_repo", {})).toEqual({
      ok: false,
      refusal: "not_allowed",
    });
    for (const url of [
      "http://mcp.example.com/mcp",
      "https://10.0.0.1/mcp",
      "https://other.example.com/mcp",
    ]) {
      expect(await remote.tools({ ...SERVER, url })).toEqual({
        ok: false,
        refusal: "egress_refused",
      });
      expect(await remote.call({ ...SERVER, url }, "search", {})).toEqual({
        ok: false,
        refusal: "egress_refused",
      });
    }
    expect(server.seen).toHaveLength(0);
  });

  it("lists nothing for an empty allow-list without opening a session", async () => {
    const server = fakeServer(() => json(1, { tools: [{ name: "search" }] }));
    const remote = StreamableHttpRemoteToolSourceDriver.within(POLICY, {
      credentials: bearer,
      fetcher: server,
    });
    expect(await remote.tools({ ...SERVER, allowTools: [] })).toEqual({ ok: true, tools: [] });
    expect(server.seen).toHaveLength(0);
  });

  it("opens a forgotten session once more", async () => {
    let forgotten = 0;
    const server = fakeServer((body) => {
      if (forgotten < 1) {
        forgotten += 1;
        return new Response("gone", { status: 404 });
      }
      return json(body.id, { content: [], isError: false });
    });
    const remote = StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: server });
    expect(await remote.call(SERVER, "search", {})).toEqual({
      ok: true,
      content: [],
      isError: false,
    });
    expect(server.seen.map((request) => request.method)).toEqual([
      "initialize",
      "notifications/initialized",
      "tools/call",
      "initialize",
      "notifications/initialized",
      "tools/call",
    ]);

    const always = fakeServer(() => new Response("gone", { status: 404 }));
    expect(
      await StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: always }).call(
        SERVER,
        "search",
        {},
      ),
    ).toEqual({ ok: false, refusal: "http_error", status: 404 });
    expect(always.seen.filter((request) => request.method === "tools/call")).toHaveLength(2);
  });

  it.each<[(id?: number) => Response, Readonly<Record<string, unknown>>]>([
    [() => new Response("no", { status: 401 }), { refusal: "http_error", status: 401 }],
    [
      () => new Response(null, { status: 302, headers: { location: "https://evil.example.com/" } }),
      { refusal: "http_error", status: 302 },
    ],
    [
      (id?: number) =>
        new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: { code: -32_602, message: "secret detail" },
          }),
          { headers: { "content-type": "application/json" } },
        ),
      { refusal: "server_error", code: -32_602 },
    ],
    [
      () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      { refusal: "protocol_error" },
    ],
    [
      () => new Response("{not json", { headers: { "content-type": "application/json" } }),
      { refusal: "protocol_error" },
    ],
    [(id?: number) => json(id, { content: "flat" }), { refusal: "protocol_error" }],
    [() => json(999, { content: [] }), { refusal: "protocol_error" }],
    [
      (id?: number) => json(id, { content: [] }, { "content-length": "9000" }),
      { refusal: "too_large", status: 200 },
    ],
    [
      (id?: number) => json(id, { content: [{ type: "text", text: "x".repeat(5000) }] }),
      { refusal: "too_large", status: 200 },
    ],
  ])("refuses a bad answer", async (answer, refusal) => {
    const server = fakeServer((body) => answer(body.id));
    expect(
      await StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: server }).call(
        SERVER,
        "search",
        {},
      ),
    ).toEqual({ ok: false, ...refusal });
  });

  it("refuses a server that cannot open a session, and retries the opening on the next call", async () => {
    let calls = 0;
    const fetcher = async (): Promise<Response> => {
      calls += 1;
      return new Response("down", { status: 503 });
    };
    const remote = StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher });
    expect(await remote.tools(SERVER)).toEqual({ ok: false, refusal: "http_error", status: 503 });
    expect(await remote.tools(SERVER)).toEqual({ ok: false, refusal: "http_error", status: 503 });
    expect(calls).toBe(2);
  });

  it("refuses a timeout and an unreachable host", async () => {
    expect(
      await StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: timeout }).tools(SERVER),
    ).toEqual({ ok: false, refusal: "timeout" });
    expect(
      await StreamableHttpRemoteToolSourceDriver.within(POLICY, { fetcher: down }).tools(SERVER),
    ).toEqual({ ok: false, refusal: "unreachable" });
  });

  it("drops a credential header that names a protocol header", async () => {
    const server = fakeServer((body) => json(body.id, { tools: [] }));
    await StreamableHttpRemoteToolSourceDriver.within(POLICY, {
      fetcher: server,
      credentials: async () => ({
        "Mcp-Session-Id": "forged",
        Accept: "text/plain",
        authorization: "Bearer t0k3n",
      }),
    }).tools(SERVER);
    expect(server.seen[0]?.headers).toEqual({
      authorization: "Bearer t0k3n",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    });
    expect(server.seen[2]?.headers["mcp-session-id"]).toBe("s-1");
    expect(server.seen[2]?.headers["Mcp-Session-Id"]).toBeUndefined();
  });
  it("bounds the default fetch by the policy's timeoutMs and refuses a server that never answers as a timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise((_resolve, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    );
    // no fetcher injected: the driver's own default, outboundFetch within the policy's limit
    const listing = StreamableHttpRemoteToolSourceDriver.within({
      ...POLICY,
      timeoutMs: 3000,
    }).tools(SERVER);
    await vi.advanceTimersByTimeAsync(3000);
    expect(await listing).toEqual({ ok: false, refusal: "timeout" });
  });
});
