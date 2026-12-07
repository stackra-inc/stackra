/**
 * Stackra file contract:
 * Purpose: `connectMcp(input, output, handle?, signal?)`, an MCP stdio connection over two streams: newline-delimited JSON-RPC
 *          2.0 both ways. The returned peer sends requests and notifications; `handle` answers what the other end
 *          sends. The local server and the Encore proxy client are both one of these.
 * Boundary: framing and correlation only; no MCP method is known here. A line that is not JSON is answered with a
 *           parse error; a response to no waiting request is dropped. When the input ends (a client that pipes its
 *           requests and closes its end, `printf … | stackra mcp`), a last line without its newline is still read,
 *           and every request already received is answered before the connection closes (STA-3462, R17): only the
 *           requests this end sent fail at once, since no answer can arrive on an ended input. An input destroyed
 *           without an end or one that fails closes the connection at once, and so does the `signal`'s abort, even
 *           while an ended input still waits for answers (a SIGTERM never waits for a slow tool call).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode over stdio); R-29.
 */
import type { Readable, Writable } from "node:stream";

import { McpProtocolError } from "#node/errors/mcp-protocol.error";
import type { McpHandler } from "#node/types/mcp-handler.type";
import type { McpPeer } from "#node/types/mcp-peer.type";

/** One parsed JSON-RPC message. */
type Message = {
  readonly id?: number | string | null;
  readonly method?: unknown;
  readonly params?: unknown;
  readonly result?: unknown;
  readonly error?: { readonly code: number; readonly message: string };
};

/** The default handler: every method is unknown. */
const unknownMethod: McpHandler = (method) =>
  Promise.reject(new McpProtocolError(-32_601, `Method not found: ${method}`));

/**
 * A connection reading `input` and writing `output`.
 *
 * @param input - where the other end's messages arrive (a child's stdout, or this process's stdin).
 * @param output - where this end's messages go.
 * @param handle - answers incoming requests and notifications; defaults to refusing every method.
 * @param signal - closes the connection at once when it aborts, answers still underway included; an input destroyed
 *                 after it ended sends no event, so a drain would otherwise outlive the abort.
 * @example
 * const encore = connectMcp(child.stdout, child.stdin);
 * await encore.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo });
 */
export function connectMcp(
  input: Readable,
  output: Writable,
  handle: McpHandler = unknownMethod,
  signal?: AbortSignal,
): McpPeer {
  let nextId = 1;
  let isClosed = false;
  let settle!: () => void;
  const closed = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const pending = new Map<
    number | string,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();

  const send = (message: object): void => {
    if (!isClosed && output.writable)
      output.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  };

  // The answers still being worked out for requests the other end sent: an ended input waits for them (R17).
  const answering = new Set<Promise<void>>();

  const respond = async (id: number | string, method: string, params: unknown): Promise<void> => {
    try {
      send({ id, result: (await handle(method, params)) ?? {} });
    } catch (error) {
      const code = error instanceof McpProtocolError ? error.code : -32_603;
      send({ id, error: { code, message: (error as Error).message } });
    }
  };

  /** Answers one request, tracked in `answering` until its answer is sent. */
  const answer = (id: number | string, method: string, params: unknown): void => {
    const task = respond(id, method, params);
    answering.add(task);
    void task.finally(() => answering.delete(task));
  };

  const receive = (line: string): void => {
    if (line.trim() === "") return;
    let message: Message;
    try {
      message = JSON.parse(line) as Message;
    } catch {
      send({ id: null, error: { code: -32_700, message: "Parse error" } });
      return;
    }
    if (typeof message.method === "string") {
      if (message.id === undefined || message.id === null)
        void handle(message.method, message.params).catch(() => {});
      else answer(message.id, message.method, message.params);
      return;
    }
    if (message.id === undefined || message.id === null) return;
    const waiting = pending.get(message.id);
    if (waiting === undefined) return;
    pending.delete(message.id);
    if (message.error)
      waiting.reject(new McpProtocolError(message.error.code, message.error.message));
    else waiting.resolve(message.result);
  };

  /** Closes at once: no more writes, every request this end sent fails, and `closed` settles. */
  const end = (): void => {
    if (isClosed) return;
    isClosed = true;
    signal?.removeEventListener("abort", end);
    for (const waiting of pending.values()) waiting.reject(new Error("MCP connection closed"));
    pending.clear();
    settle();
  };
  // An abort stops at once, a drain included: its answers still underway are dropped, not awaited.
  if (signal?.aborted === true) end();
  else signal?.addEventListener("abort", end, { once: true });

  let buffer = "";
  let draining = false;
  /**
   * The input ended: read a last line that has no newline, fail the requests this end sent (nothing can answer them
   * now), then close once every request already received is answered, so a piped client gets every answer (R17).
   */
  const drain = (): void => {
    if (isClosed || draining) return;
    draining = true;
    const last = buffer;
    buffer = "";
    receive(last);
    for (const waiting of pending.values()) waiting.reject(new Error("MCP connection closed"));
    pending.clear();
    // `allSettled` reads the set now: the answers already underway, which delete themselves as they finish.
    void Promise.allSettled(answering).then(end);
  };
  input.setEncoding("utf8");
  input.on("data", (chunk: string) => {
    buffer += chunk;
    for (let at = buffer.indexOf("\n"); at !== -1; at = buffer.indexOf("\n")) {
      const line = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      receive(line);
    }
  });
  // Only an input that ends drains: one destroyed without an end (`serveLocalMcp`'s abort on SIGTERM) or one that
  // fails closes at once, and the `close` that follows a drained `end` changes nothing.
  input.on("end", drain);
  input.on("close", () => {
    if (!draining) end();
  });
  input.on("error", end);
  // A peer that exits makes the next write fail with EPIPE; that ends the connection instead of the process.
  output.on("error", end);

  return {
    request: (method, params) =>
      new Promise((resolve, reject) => {
        // An ended input can carry no answer, so a request sent while draining fails at once too.
        if (isClosed || draining) {
          reject(new Error("MCP connection closed"));
          return;
        }
        const id = nextId++;
        pending.set(id, { resolve, reject });
        send({ id, method, ...(params === undefined ? {} : { params }) });
      }),
    notify: (method, params) => send({ method, ...(params === undefined ? {} : { params }) }),
    close: () => {
      end();
      input.destroy();
      if (!output.destroyed) output.end();
    },
    closed,
  };
}
