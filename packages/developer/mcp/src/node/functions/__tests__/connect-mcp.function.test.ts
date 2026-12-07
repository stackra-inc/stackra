/**
 * Stackra file contract:
 * Purpose: unit tests of `connectMcp`: two connected peers exchange requests, results and notifications over
 *          newline-delimited JSON split across chunks; a handler's `McpProtocolError` reaches the caller with its code;
 *          an unknown method and a line that is not JSON get the JSON-RPC errors; closing fails waiting requests; an
 *          input that ends (a piped client) still gets an answer to every request it sent, the last line read even
 *          without its newline, before the connection closes (STA-3462, R17); its abort signal closes it at once, a
 *          drain included, and drops an answer that arrives later.
 * Boundary: test only; in-memory streams.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0282 (decision 5).
 */
import { PassThrough } from "node:stream";

import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { McpProtocolError } from "#node/errors/mcp-protocol.error";
import { connectMcp } from "#node/functions/connect-mcp.function";
import type { McpHandler } from "#node/types/mcp-handler.type";

/** Two peers wired to each other; `server` answers with `handle`. */
function pair(handle?: McpHandler) {
  const toServer = new PassThrough();
  const toClient = new PassThrough();
  return {
    client: connectMcp(toClient, toServer),
    server: connectMcp(toServer, toClient, handle),
    toServer,
    toClient,
  };
}

/** The next line written to `stream`, parsed. */
const nextMessage = (stream: PassThrough): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    stream.once("data", (chunk: Buffer) => resolve(JSON.parse(chunk.toString())));
  });

describe("connectMcp", () => {
  it("answers a request with the handler's result and passes notifications", async () => {
    const handle = vi.fn<McpHandler>(async (method, params) => ({ method, params }));
    const { client } = pair(handle);

    await expect(client.request("tools/list", { cursor: "a" })).resolves.toEqual({
      method: "tools/list",
      params: { cursor: "a" },
    });
    client.notify("notifications/initialized");
    await vi.waitFor(() =>
      expect(handle).toHaveBeenCalledWith("notifications/initialized", undefined),
    );
  });

  it("carries a handler's error code and refuses unknown methods by default", async () => {
    const { client } = pair(async () => {
      throw new McpProtocolError(-32_602, "Unknown tool: deploy");
    });
    await expect(client.request("tools/call")).rejects.toMatchObject({
      code: -32_602,
      message: "Unknown tool: deploy",
    });

    const { client: other } = pair();
    await expect(other.request("anything")).rejects.toMatchObject({ code: -32_601 });
  });

  it("reassembles a message split across chunks and answers bad JSON with a parse error", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    connectMcp(input, output, async () => "pong");

    const reply = nextMessage(output);
    input.write('{"jsonrpc":"2.0","id":7,"meth');
    input.write('od":"ping"}\n');
    await expect(reply).resolves.toEqual({ jsonrpc: "2.0", id: 7, result: "pong" });

    const parseError = nextMessage(output);
    input.write("not json\n");
    await expect(parseError).resolves.toMatchObject({ id: null, error: { code: -32_700 } });
  });

  it("fails waiting requests when the other end closes", async () => {
    const { client, toClient } = pair(() => new Promise(() => {}));
    const waiting = client.request("tools/list");
    toClient.end();
    await expect(waiting).rejects.toThrow("MCP connection closed");
    await expect(client.closed).resolves.toBeUndefined();
    await expect(client.request("ping")).rejects.toThrow("MCP connection closed");
  });

  it("answers every request received before the input ended, then closes (a piped client, R17)", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const lines: string[] = [];
    output.on("data", (chunk: Buffer) =>
      lines.push(...chunk.toString().split("\n").filter(Boolean)),
    );
    // A slow answer, as `tools/list` is while it waits for the upstream tools.
    const server = connectMcp(input, output, async (method) => {
      await new Promise((resolve) => {
        setTimeout(resolve, 20);
      });
      return { method };
    });

    input.write('{"jsonrpc":"2.0","id":1,"method":"initialize"}\n');
    input.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    // The last request has no newline before the input ends.
    input.end('{"jsonrpc":"2.0","id":2,"method":"tools/list"}');

    await expect(server.closed).resolves.toBeUndefined();
    await vi.waitFor(() => expect(lines).toHaveLength(2));
    expect(lines.map((line) => JSON.parse(line) as Record<string, unknown>)).toEqual([
      { jsonrpc: "2.0", id: 1, result: { method: "initialize" } },
      { jsonrpc: "2.0", id: 2, result: { method: "tools/list" } },
    ]);
    // Nothing can answer a request sent on an ended input.
    await expect(server.request("ping")).rejects.toThrow("MCP connection closed");
  });

  it("closes at once when the input is destroyed without an end, as an abort does", async () => {
    const input = new PassThrough();
    const server = connectMcp(input, new PassThrough(), () => new Promise(() => {}));
    // A request whose answer never comes: a destroyed input does not wait for it.
    input.write('{"jsonrpc":"2.0","id":1,"method":"tools/call"}\n');
    input.destroy();
    await expect(server.closed).resolves.toBeUndefined();
  });

  it("closes at once when its signal aborts during a drain, without waiting for the answer underway", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const written: string[] = [];
    output.on("data", (chunk: Buffer) => written.push(chunk.toString()));
    // The answer comes only when the test lets it: a long tool call still running when the signal fires.
    let answer!: () => void;
    const controller = new AbortController();
    const server = connectMcp(
      input,
      output,
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ late: true });
        }),
      controller.signal,
    );
    // The input ends with the request still unanswered, so the connection drains; an ended input that is then
    // destroyed sends no further event, so only the signal can stop the drain.
    input.end('{"jsonrpc":"2.0","id":1,"method":"tools/call"}\n');
    await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
    controller.abort("SIGTERM");
    await expect(server.closed).resolves.toBeUndefined();
    // An answer that arrives after the abort is dropped, not written.
    answer();
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(written).toEqual([]);
  });

  it("does not open when its signal has already aborted", async () => {
    const controller = new AbortController();
    controller.abort("SIGTERM");
    const peer = connectMcp(new PassThrough(), new PassThrough(), undefined, controller.signal);
    await expect(peer.closed).resolves.toBeUndefined();
    await expect(peer.request("ping")).rejects.toThrow("MCP connection closed");
  });
});
