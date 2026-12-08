/**
 * Stackra file contract:
 * Purpose: `serveEgressProxy(options)`, the egress gateway as the HTTP forward proxy a container sandbox's
 *          `HTTP_PROXY`/`HTTPS_PROXY` point at (ADR 0543 decision 4). Every request must carry `Proxy-Authorization:
 *          Basic` with the task reference and its `egressProxyToken` (407 otherwise); the reference's policy comes
 *          from `EgressPolicySource` (none: audited `no_policy`, 403). An absolute-form request (`GET http://host/…`)
 *          goes through `EgressGateway.send` whole: floor, allow-list, credentials (a credentialed host is upgraded
 *          to HTTPS at the gateway), size cap and audit. A `CONNECT host:port` tunnel is checked by
 *          `EgressGateway.openTunnel` (floor and allow-list; no credential, since TLS runs end to end) and audited
 *          once when it closes, with the bytes each way. Both resolve the host first and refuse a name that resolves
 *          to a floor address; a tunnel connects to the address that was checked.
 * Boundary: node only (`node:http`, `node:net`). Returns the server, not yet listening; the host calls `listen` on the
 *           provider's private network only, never on a public address. A denial answers 403 with the reason and
 *           nothing else; an upstream failure answers 502. It refuses to start without a token key. It never logs a
 *           header, a body or a token. Nothing a sandbox sends can crash it: unreadable proxy credentials are a 407, a
 *           policy source that fails is a 502, and an error it cannot answer (the audit write when a tunnel closes)
 *           goes to `options.onError`, never to an unhandled rejection that would end the process for every tenant.
 * Runtime: node
 * Governing contract: ADR 0543 (decisions 4 and 5); RFC 9110 (sections 9.3.6 and 11.7: CONNECT, proxy auth).
 */
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { connect } from "node:net";
import type { Duplex } from "node:stream";

import { isRefusal } from "@stackra/errors";

import type { EgressPolicy } from "#contracts/index";
import { EGRESS_DROPPED_HEADERS } from "#core/constants/egress-dropped-headers.constant";
import { EgressDeniedError } from "#core/errors/egress-denied.error";
import { egressProxyToken } from "#core/functions/egress-proxy-token.function";
import { resolvesToFloor } from "#node/functions/resolves-to-floor.function";
import type { EgressProxyOptions } from "#node/types/egress-proxy-options.type";

/** The proxy's answer when the credentials are missing or wrong. */
const CHALLENGE = 'Basic realm="stackra-egress"';

/** Whether `a` and `b` are the same token, in constant time. */
function sameToken(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** The task reference of a request whose proxy credentials are valid, or `undefined`. */
async function referenceOf(request: IncomingMessage, key: string): Promise<string | undefined> {
  const header = request.headers["proxy-authorization"];
  if (typeof header !== "string" || !header.startsWith("Basic ")) return undefined;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const colon = decoded.indexOf(":");
  if (colon <= 0) return undefined;
  let reference: string;
  try {
    reference = decodeURIComponent(decoded.slice(0, colon));
  } catch {
    // A malformed escape (`%E0%A4%A`) is unreadable credentials, not a crash.
    return undefined;
  }
  const token = decoded.slice(colon + 1);
  return sameToken(token, await egressProxyToken(key, reference)) ? reference : undefined;
}

/** The request body, or `undefined` when it passes `cap` bytes. */
async function bodyOf(request: IncomingMessage, cap: number): Promise<Uint8Array | undefined> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    total += buffer.byteLength;
    if (total > cap) return undefined;
    chunks.push(buffer);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/** Answers a plain-text status. */
function answer(response: ServerResponse, status: number, text: string, headers = {}): void {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8", ...headers });
  response.end(`${text}\n`);
}

/**
 * The egress proxy server.
 *
 * @throws TypeError when `options.tokenKey` is empty.
 * @example
 * const server = serveEgressProxy({ gateway, policies, tokenKey: config.egressTokenKey,
 *   floorHosts: config.egress.floorHosts, maxRequestBytes: config.egress.maxResponseBytes });
 * server.listen(3128, "10.0.0.2");
 */
export function serveEgressProxy(options: EgressProxyOptions): Server {
  if (options.tokenKey === "")
    throw new TypeError(
      "SANDBOX_EGRESS_TOKEN_KEY is unset, so the egress proxy cannot check a sandbox",
    );
  const { gateway, policies, tokenKey, floorHosts, maxRequestBytes } = options;
  /** Reports an error no answer can carry; the default drops it, so the proxy keeps serving. */
  const onError = options.onError ?? (() => undefined);

  /** The policy of an authenticated request, or the reason it has none. */
  const policyOf = async (
    request: IncomingMessage,
  ): Promise<{ policy?: EgressPolicy; reference?: string }> => {
    const reference = await referenceOf(request, tokenKey);
    if (reference === undefined) return {};
    const policy = await policies.policyFor(reference);
    return policy === undefined ? { reference } : { reference, policy };
  };

  const server = createServer((request, response) => {
    const handle = async (): Promise<void> => {
      let found: Awaited<ReturnType<typeof policyOf>>;
      try {
        found = await policyOf(request);
      } catch (error) {
        // The policy source failed: nothing is sent, and the sandbox sees a gateway error.
        onError(error);
        return answer(response, 502, "egress failed");
      }
      const { policy, reference } = found;
      if (reference === undefined)
        return answer(response, 407, "proxy credentials required", {
          "proxy-authenticate": CHALLENGE,
        });
      const url = request.url ?? "";
      const method = request.method ?? "GET";
      const headers: Record<string, string> = {};
      for (const [name, value] of Object.entries(request.headers))
        if (typeof value === "string" && !EGRESS_DROPPED_HEADERS.has(name)) headers[name] = value;
      try {
        if (policy === undefined)
          return await gateway.denyUnknown(reference, { url, method, headers });
        const body = await bodyOf(request, maxRequestBytes);
        if (body === undefined) return answer(response, 413, "request body too large");
        const egress = { url, method, headers, ...(body.byteLength > 0 ? { body } : {}) };
        let host = "";
        try {
          host = new URL(url).hostname.replaceAll(/^\[|\]$/g, "");
        } catch {
          host = "";
        }
        if (host !== "" && (await resolvesToFloor(host, floorHosts)).floor)
          return await gateway.refuse(egress, policy, "floor");
        const upstream = await gateway.send(egress, policy);
        const out: Record<string, string> = {};
        for (const [name, value] of Object.entries(upstream.headers))
          if (!EGRESS_DROPPED_HEADERS.has(name) && name !== "content-encoding") out[name] = value;
        response.writeHead(upstream.status, out);
        response.end(upstream.body);
      } catch (error) {
        if (error instanceof EgressDeniedError)
          answer(response, 403, `egress denied: ${error.reason}`);
        else answer(response, 502, isRefusal(error) ? "egress failed" : "upstream failed");
      }
    };
    // The last guard: an answer that throws (the sandbox hung up) ends this request, never the process.
    handle().catch((error: unknown) => {
      onError(error);
      if (!response.headersSent) answer(response, 502, "egress failed");
      else response.destroy();
    });
  });

  server.on("connect", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    /** Ends the tunnel request with `status` and no body. */
    const reject = (status: string): void => {
      socket.end(`HTTP/1.1 ${status}\r\n\r\n`);
    };
    const handle = async (): Promise<void> => {
      let found: Awaited<ReturnType<typeof policyOf>>;
      try {
        found = await policyOf(request);
      } catch (error) {
        onError(error);
        reject("502 Bad Gateway");
        return;
      }
      const { policy, reference } = found;
      if (reference === undefined) {
        socket.end(
          `HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: ${CHALLENGE}\r\n\r\n`,
        );
        return;
      }
      const target = /^\[?([^\]]+?)\]?:(\d{1,5})$/.exec(request.url ?? "");
      const host = target?.[1] ?? "";
      const port = Number(target?.[2] ?? 0);
      try {
        if (policy === undefined)
          return await gateway.denyUnknown(reference, {
            url: `https://${host}/`,
            method: "CONNECT",
            headers: {},
          });
        if (target === null || port < 1 || port > 65_535)
          return await gateway.refuse({ url: "", method: "CONNECT", headers: {} }, policy, "url");
        const close = await gateway.openTunnel(host, port, policy);
        const resolved = await resolvesToFloor(host, floorHosts);
        if (resolved.floor || resolved.address === undefined)
          return await gateway.refuse(
            { url: `https://${host}/`, method: "CONNECT", headers: {} },
            policy,
            "floor",
          );
        let bytesOut = head.byteLength;
        let bytesIn = 0;
        const upstream = connect(port, resolved.address, () => {
          socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
          if (head.byteLength > 0) upstream.write(head);
          socket.pipe(upstream);
          upstream.pipe(socket);
        });
        socket.on("data", (chunk: Buffer) => {
          bytesOut += chunk.byteLength;
        });
        upstream.on("data", (chunk: Buffer) => {
          bytesIn += chunk.byteLength;
        });
        let closed = false;
        const finish = (): void => {
          if (closed) return;
          closed = true;
          socket.destroy();
          upstream.destroy();
          // The tunnel is over, so a failed audit write cannot refuse it; it is reported, never left unhandled.
          close(bytesOut, bytesIn).catch(onError);
        };
        upstream.on("error", () => {
          reject("502 Bad Gateway");
          finish();
        });
        upstream.on("close", finish);
        socket.on("error", finish);
        socket.on("close", finish);
      } catch (error) {
        reject(error instanceof EgressDeniedError ? "403 Forbidden" : "502 Bad Gateway");
      }
    };
    handle().catch((error: unknown) => {
      onError(error);
      socket.destroy();
    });
  });
  return server;
}
