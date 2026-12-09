/**
 * Stackra file contract:
 * Purpose: `StreamableHttpRemoteToolSourceDriver`, the `RemoteToolSource` over MCP's streamable-HTTP transport: it
 *          opens a session with `initialize` and `notifications/initialized`, lists tools with `tools/list` (page by
 *          page, up to the policy's page limit) and calls one with `tools/call`, reading each answer as JSON or as a
 *          server-sent event stream, within a `RemoteToolPolicy`.
 * Boundary: built by `within(policy, options?)`; its constructor takes nothing so gen can name it, and a driver built
 *           without a policy is unusable (the policy comes from settings, never a default). Order of checks: the
 *           allow-list (`remoteToolAllowed`, a refused call sends nothing, and an empty allow-list lists nothing
 *           unsent), then the egress bound (`checkEgress` on the server URL), then the network. Every request is a
 *           POST with `redirect: "manual"` (a redirect is an `http_error`, never followed, so credentials never reach
 *           another host), `credentials: "omit"`, the policy's time limit and byte limit. The default fetch is
 *           `outboundFetch` bounded by that `timeoutMs` (`policyFetcher`), sent once; the same limit also bounds the
 *           answer's body, through the request's signal. Credentials come from the
 *           injected resolver per request and are neither kept nor returned. One session per server key and URL is
 *           kept in the instance; a 404 on a session opens a new one once (the server forgot it). A refusal carries
 *           the code, the HTTP status or the JSON-RPC error code, never a body, header or message. Server requests and
 *           notifications inside an event stream are skipped: the client declares no capabilities. Server only (Node,
 *           Workers): it needs `redirect: "manual"`.
 * Runtime: node
 * Governing contract: ADR 0492 (one AI runtime); ADR 0450 (decision 3, the egress bound); ADR 0308 (rule 12); wave-3
 *                     plan Q14; STA-3540; STA-3557; MCP specification, "Transports: Streamable HTTP" (2025-06-18);
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the default fetch is bounded by the policy).
 */
import { Driver } from "@stackra/container";
import type { Json } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { RequestTimedOutError } from "@stackra/transport";

import { RemoteToolRefusal } from "#contracts/enums/remote-tool-refusal.enum";
import { RemoteToolSource } from "#contracts/ports/remote-tool-source.port";
import type { RemoteTool } from "#contracts/types/remote-tool.type";
import type { RemoteToolCallResult } from "#contracts/types/remote-tool-call-result.type";
import type { RemoteToolContent } from "#contracts/types/remote-tool-content.type";
import type { RemoteToolFailure } from "#contracts/types/remote-tool-failure.type";
import type { RemoteToolListResult } from "#contracts/types/remote-tool-list-result.type";
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";
import { checkEgress } from "#core/functions/check-egress.function";
import { policyFetcher } from "#core/functions/policy-fetcher.function";
import { remoteToolAllowed } from "#core/functions/remote-tool-allowed.function";
import type { RemoteToolCredentials } from "#core/types/remote-tool-credentials.type";
import type { RemoteToolPolicy } from "#core/types/remote-tool-policy.type";
import type { StreamableHttpRemoteToolOptions } from "#core/types/streamable-http-remote-tool-options.type";

/** The content types read as one JSON-RPC message (or a batch of them). */
const JSON_TYPE = /^\s*application\/json\b/i;

/** The content type of a server-sent event stream. */
const EVENT_STREAM_TYPE = /^\s*text\/event-stream\b/i;

/** A refusal for an answer that is not MCP. */
const PROTOCOL_ERROR: RemoteToolFailure = Object.freeze({
  ok: false,
  refusal: RemoteToolRefusal.ProtocolError,
});

/** An open MCP session: the id the server gave (none for a stateless server) and the negotiated protocol version. */
interface Session {
  readonly ok: true;
  readonly id?: string;
  readonly version: string;
}

/** A JSON-RPC result, with the session id header the answer carried. */
interface Answered {
  readonly ok: true;
  readonly result: Readonly<Record<string, unknown>>;
  readonly sessionId?: string;
}

/** True when `value` is a plain JSON object. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `text` parsed as JSON, or undefined when it is not JSON. */
function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** The answer to request `id` in `parsed` (one message or a batch): a message with that id and no `method`. */
function answerIn(parsed: unknown, id: number): Readonly<Record<string, unknown>> | undefined {
  const messages = Array.isArray(parsed) ? parsed : [parsed];
  return messages.find(
    (message): message is Readonly<Record<string, unknown>> =>
      isRecord(message) && message.id === id && message.method === undefined,
  );
}

/**
 * Reads `response`'s body as text, up to `maxBytes`, handing each decoded piece to `onText`, and stops early when
 * `onText` answers true. False when the body passes `maxBytes` (the rest is cancelled).
 */
async function readText(
  response: Response,
  maxBytes: number,
  onText: (text: string, done: boolean) => boolean,
): Promise<boolean> {
  if (response.body === null) {
    onText("", true);
    return true;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      onText(decoder.decode(), true);
      return true;
    }
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return false;
    }
    if (onText(decoder.decode(value, { stream: true }), false)) {
      await reader.cancel();
      return true;
    }
  }
}

/** The JSON-RPC message of one server-sent event: its `data:` lines joined, parsed. */
function eventMessage(event: string): unknown {
  const data = event
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(line.startsWith("data: ") ? 6 : 5));
  return data.length === 0 ? undefined : parse(data.join("\n"));
}

/**
 * The answer to request `id` in `response`: read as one JSON body, or event by event from a stream until the answer
 * arrives. `"too_large"` when the body passes `maxBytes`; undefined when no answer to `id` is in it.
 */
async function readAnswer(
  response: Response,
  id: number,
  maxBytes: number,
): Promise<Readonly<Record<string, unknown>> | "too_large" | undefined> {
  const contentType = response.headers.get("content-type") ?? "";
  let answer: Readonly<Record<string, unknown>> | undefined;
  if (EVENT_STREAM_TYPE.test(contentType)) {
    let buffer = "";
    const fits = await readText(response, maxBytes, (text, done) => {
      // Lines end in CRLF, LF or CR; a CR at the very end waits for the next piece, which may bring its LF.
      buffer = (buffer + text).replaceAll(/\r\n|\r(?!$)/g, "\n");
      const events = buffer.split("\n\n");
      buffer = done ? "" : (events.pop() ?? "");
      for (const event of events) {
        answer = answerIn(eventMessage(event), id);
        if (answer !== undefined) return true;
      }
      return false;
    });
    return fits ? answer : "too_large";
  }
  if (!JSON_TYPE.test(contentType)) {
    await response.body?.cancel();
    return undefined;
  }
  let body = "";
  const fits = await readText(response, maxBytes, (text) => {
    body += text;
    return false;
  });
  return fits ? answerIn(parse(body), id) : "too_large";
}

/** The refusal of a request that threw: `timeout` for the time limit, `unreachable` for anything else. */
function failureOf(error: unknown): RemoteToolFailure {
  // The limit shows as `RequestTimedOutError` while the headers are awaited, and as `AbortSignal.timeout`'s
  // DOMException named TimeoutError (not always an `Error` subclass) while the body is read or when the fetch
  // injected by the service applies it.
  const timedOut =
    isRefusal(error, RequestTimedOutError) ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "TimeoutError");
  return {
    ok: false,
    refusal: timedOut ? RemoteToolRefusal.Timeout : RemoteToolRefusal.Unreachable,
  };
}

/** The `RemoteTool` of one `tools/list` entry, or undefined when the entry is not a tool. */
function toolOf(server: string, entry: unknown): RemoteTool | undefined {
  if (!isRecord(entry) || typeof entry.name !== "string" || entry.name === "") return undefined;
  const { name, title, description, inputSchema, annotations } = entry;
  return Object.freeze({
    server,
    name,
    ...(typeof title === "string" ? { title } : {}),
    ...(typeof description === "string" ? { description } : {}),
    inputSchema: isRecord(inputSchema)
      ? (inputSchema as { readonly [key: string]: Json })
      : { type: "object" },
    readOnly: isRecord(annotations) && annotations.readOnlyHint === true,
  });
}

/**
 * Lists and calls the tools of outside MCP servers over streamable HTTP.
 *
 * @example
 * container.bind(RemoteToolSource, () =>
 *   StreamableHttpRemoteToolSourceDriver.within(settings.remoteTools, {
 *     credentials: async (server) => (await connections.byId(LinearMcpConnection, server.key)).credentials(),
 *     fetcher: egressFetch,
 *   }),
 * );
 */
export class StreamableHttpRemoteToolSourceDriver extends Driver(RemoteToolSource) {
  /** The egress bound and limits; set by `within`. */
  private policy!: RemoteToolPolicy;

  /** The credentials resolver; none sends no credentials. */
  private credentials: RemoteToolCredentials = async () => ({});

  /** The fetch function; `within` sets it, bounded by the policy's time limit unless the caller injects one. */
  private fetcher!: typeof fetch;

  /** The open (or opening) session of each server key and URL. */
  private readonly sessions = new Map<string, Promise<Session | RemoteToolFailure>>();

  /** The next JSON-RPC request id. */
  private nextId = 1;

  /**
   * A driver bound by `policy`.
   *
   * @param policy - the egress bound and limits, from settings.
   * @param options - the credentials resolver and the fetch function.
   * @returns the driver.
   */
  static within(
    policy: RemoteToolPolicy,
    options: StreamableHttpRemoteToolOptions = {},
  ): StreamableHttpRemoteToolSourceDriver {
    const driver = new StreamableHttpRemoteToolSourceDriver();
    driver.policy = policy;
    if (options.credentials !== undefined) driver.credentials = options.credentials;
    driver.fetcher = options.fetcher ?? policyFetcher("ai.remote_tool", policy.timeoutMs);
    return driver;
  }

  /**
   * The granted tools of `server`, read page by page up to the policy's page limit, or the refusal. An empty allow-list
   * grants nothing, so it lists nothing without opening a session: no request and no credential reaches the server.
   */
  async tools(server: RemoteToolServer): Promise<RemoteToolListResult> {
    if (server.allowTools.length === 0) return { ok: true, tools: Object.freeze([]) };
    if (checkEgress(server.url, this.policy) !== undefined)
      return { ok: false, refusal: RemoteToolRefusal.EgressRefused };
    const tools: RemoteTool[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < this.policy.maxPages; page += 1) {
      const answer = await this.request(
        server,
        "tools/list",
        cursor === undefined ? {} : { cursor },
      );
      if (!answer.ok) return answer;
      const { tools: listed, nextCursor } = answer.result;
      if (!Array.isArray(listed)) return PROTOCOL_ERROR;
      for (const entry of listed) {
        const tool = toolOf(server.key, entry);
        if (tool === undefined) return PROTOCOL_ERROR;
        if (remoteToolAllowed(server, tool.name)) tools.push(tool);
      }
      if (typeof nextCursor !== "string" || nextCursor === "") break;
      cursor = nextCursor;
    }
    return { ok: true, tools: Object.freeze(tools) };
  }

  /** Calls tool `name` of `server` when the grant allows it, or answers the refusal. */
  async call(
    server: RemoteToolServer,
    name: string,
    input: { readonly [key: string]: Json },
  ): Promise<RemoteToolCallResult> {
    if (!remoteToolAllowed(server, name))
      return { ok: false, refusal: RemoteToolRefusal.NotAllowed };
    if (checkEgress(server.url, this.policy) !== undefined)
      return { ok: false, refusal: RemoteToolRefusal.EgressRefused };
    const answer = await this.request(server, "tools/call", { name, arguments: input });
    if (!answer.ok) return answer;
    const { content, structuredContent, isError } = answer.result;
    if (
      !Array.isArray(content) ||
      !content.every((item) => isRecord(item) && typeof item.type === "string") ||
      (isError !== undefined && typeof isError !== "boolean")
    )
      return PROTOCOL_ERROR;
    return {
      ok: true,
      content: Object.freeze(content as RemoteToolContent[]),
      ...(structuredContent === undefined ? {} : { structured: structuredContent as Json }),
      isError: isError === true,
    };
  }

  /** Sends request `method` in `server`'s session, opening it first; a session the server forgot is opened once more. */
  private async request(
    server: RemoteToolServer,
    method: string,
    params: Readonly<Record<string, unknown>>,
  ): Promise<Answered | RemoteToolFailure> {
    const key = `${server.key} ${server.url}`;
    for (let attempt = 0; ; attempt += 1) {
      const opening = this.sessions.get(key) ?? this.open(key, server);
      const session = await opening;
      if (!session.ok) return session;
      const answer = await this.post(server, method, params, session);
      const forgotten =
        !answer.ok &&
        answer.refusal === RemoteToolRefusal.HttpError &&
        answer.status === 404 &&
        session.id !== undefined;
      if (!forgotten || attempt > 0) return answer;
      if (this.sessions.get(key) === opening) this.sessions.delete(key);
    }
  }

  /** Opens a session with `server` and keeps it under `key`; a failed opening is dropped, so the next call retries. */
  private open(key: string, server: RemoteToolServer): Promise<Session | RemoteToolFailure> {
    const opening = (async (): Promise<Session | RemoteToolFailure> => {
      const answer = await this.post(server, "initialize", {
        protocolVersion: this.policy.protocolVersion,
        capabilities: {},
        clientInfo: { name: this.policy.clientName, version: this.policy.clientVersion },
      });
      if (!answer.ok) return answer;
      const version = answer.result.protocolVersion;
      if (typeof version !== "string" || version === "") return PROTOCOL_ERROR;
      const session: Session = {
        ok: true,
        version,
        ...(answer.sessionId === undefined ? {} : { id: answer.sessionId }),
      };
      const initialized = await this.notify(server, "notifications/initialized", session);
      return initialized ?? session;
    })();
    this.sessions.set(key, opening);
    // Drop a refused or thrown opening (a credentials resolver that throws rejects it); the caller still sees it.
    const drop = (): void => {
      if (this.sessions.get(key) === opening) this.sessions.delete(key);
    };
    void opening.then((session) => {
      if (!session.ok) drop();
    }, drop);
    return opening;
  }

  /**
   * The headers of one request in `session` (none before it is open). A credential header that names a protocol header
   * (`content-type`, `accept`, any `mcp-*`) is dropped, so a resolver can add authentication and nothing else.
   */
  private async headersFor(
    server: RemoteToolServer,
    session: Session | undefined,
  ): Promise<Record<string, string>> {
    const credentials = Object.entries(await this.credentials(server)).filter(([name]) => {
      const lower = name.toLowerCase();
      return lower !== "content-type" && lower !== "accept" && !lower.startsWith("mcp-");
    });
    return {
      ...Object.fromEntries(credentials),
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(session === undefined ? {} : { "mcp-protocol-version": session.version }),
      ...(session?.id === undefined ? {} : { "mcp-session-id": session.id }),
    };
  }

  /** POSTs one JSON-RPC message to `server`. Throws as `fetch` does; the callers turn that into a refusal. */
  private async send(
    server: RemoteToolServer,
    message: Readonly<Record<string, unknown>>,
    headers: Record<string, string>,
  ): Promise<Response> {
    return this.fetcher(server.url, {
      method: "POST",
      redirect: "manual",
      credentials: "omit",
      signal: AbortSignal.timeout(this.policy.timeoutMs),
      headers,
      body: JSON.stringify(message),
    });
  }

  /** Sends request `method` with `params` and reads its answer. */
  private async post(
    server: RemoteToolServer,
    method: string,
    params: Readonly<Record<string, unknown>>,
    session?: Session,
  ): Promise<Answered | RemoteToolFailure> {
    const id = this.nextId;
    this.nextId += 1;
    const headers = await this.headersFor(server, session);
    try {
      const response = await this.send(server, { jsonrpc: "2.0", id, method, params }, headers);
      const { status } = response;
      if (status < 200 || status >= 300) {
        await response.body?.cancel();
        return { ok: false, refusal: RemoteToolRefusal.HttpError, status };
      }
      if (Number(response.headers.get("content-length") ?? 0) > this.policy.maxBytes) {
        await response.body?.cancel();
        return { ok: false, refusal: RemoteToolRefusal.TooLarge, status };
      }
      const sessionId = response.headers.get("mcp-session-id") ?? undefined;
      const message = await readAnswer(response, id, this.policy.maxBytes);
      if (message === "too_large")
        return { ok: false, refusal: RemoteToolRefusal.TooLarge, status };
      if (message === undefined) return PROTOCOL_ERROR;
      if (message.error !== undefined) {
        const code = isRecord(message.error) ? message.error.code : undefined;
        return {
          ok: false,
          refusal: RemoteToolRefusal.ServerError,
          ...(typeof code === "number" ? { code } : {}),
        };
      }
      if (!isRecord(message.result)) return PROTOCOL_ERROR;
      return {
        ok: true,
        result: message.result,
        ...(sessionId === undefined ? {} : { sessionId }),
      };
    } catch (error) {
      return failureOf(error);
    }
  }

  /** Sends notification `method` in `session`; undefined when the server accepted it, else the refusal. */
  private async notify(
    server: RemoteToolServer,
    method: string,
    session: Session,
  ): Promise<RemoteToolFailure | undefined> {
    const headers = await this.headersFor(server, session);
    try {
      const response = await this.send(server, { jsonrpc: "2.0", method }, headers);
      await response.body?.cancel();
      const { status } = response;
      return status >= 200 && status < 300
        ? undefined
        : { ok: false, refusal: RemoteToolRefusal.HttpError, status };
    } catch (error) {
      return failureOf(error);
    }
  }
}
