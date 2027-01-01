/**
 * Stackra file contract:
 * Purpose: `nodeEgressRuntime()`, the Node egress runtime: the system resolver (`dns.lookup`, every address) and a
 *          `connect` that sends one request over `node:http` or `node:https` with the socket pinned to the address the
 *          guard checked, so the name cannot be resolved a second time to somewhere else (DNS rebinding). The URL's
 *          name stays the TLS server name (SNI) and the certificate check, and the `Host` header stays the URL's host.
 * Boundary: reaches `node:dns`, `node:http`, `node:https` and `node:stream` through `process.getBuiltinModule` at call
 *           time, never by a runtime import (only their types are imported, and erased), so the `.` entry stays safe to bundle for Workers and browsers; outside
 *           Node it answers `undefined`. It never follows a redirect, never pools a socket across hosts (a fresh agent
 *           per request is the default `globalAgent`, keyed by the name and the pinned address), and rejects with the
 *           request signal's reason when the caller aborts, as `fetch` does, so a timeout stays a `TimeoutError`.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decisions 2 and 4).
 */
import type { IncomingMessage } from "node:http";
import type { RequestOptions } from "node:https";
import type { LookupFunction } from "node:net";

import type { EgressAddress } from "#core/types/egress-address.type";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/** The statuses whose answer has no body. */
const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);

/** Whether this is Node (not Workers, whose `nodejs_compat` may define a `process`). */
const isNode = (): boolean =>
  typeof process !== "undefined" &&
  typeof process.getBuiltinModule === "function" &&
  process.release?.name === "node" &&
  globalThis.navigator?.userAgent !== "Cloudflare-Workers";

/**
 * The Node runtime, or `undefined` outside Node.
 *
 * @example
 * const runtime = nodeEgressRuntime(); // pins each socket to the address `assertEgress` checked
 */
export function nodeEgressRuntime(): EgressRuntime | undefined {
  if (!isNode()) return undefined;
  const dns = process.getBuiltinModule("node:dns");
  const http = process.getBuiltinModule("node:http");
  const https = process.getBuiltinModule("node:https");
  const { Readable } = process.getBuiltinModule("node:stream");
  return {
    name: "node",
    resolve: async (host) =>
      (await dns.promises.lookup(host, { all: true, verbatim: true })).map(
        ({ address, family }): EgressAddress => ({ address, family: family === 6 ? 6 : 4 }),
      ),
    connect: async (request, address) => {
      const url = new URL(request.url);
      const body = request.body === null ? undefined : new Uint8Array(await request.arrayBuffer());
      const headers: Record<string, string> = {};
      request.headers.forEach((value, name) => {
        headers[name] = value;
      });
      return new Promise<Response>((resolve, reject) => {
        /** Answers the request with what the server sent. */
        const onAnswer = (incoming: IncomingMessage): void => {
          const answer = new Headers();
          for (const [name, value] of Object.entries(incoming.headers)) {
            if (value === undefined) continue;
            for (const item of Array.isArray(value) ? value : [value]) answer.append(name, item);
          }
          const status = incoming.statusCode ?? 502;
          const empty = request.method === "HEAD" || NULL_BODY_STATUSES.has(status);
          if (empty) incoming.resume();
          resolve(
            new Response(
              empty ? null : (Readable.toWeb(incoming) as unknown as ReadableStream<Uint8Array>),
              { status, statusText: incoming.statusMessage ?? "", headers: answer },
            ),
          );
        };
        /** The checked address, whatever the resolver would answer now; the name stays SNI and Host. */
        const lookup: LookupFunction = (_host, options, callback) => {
          if (address === undefined) return;
          if (options.all === true) callback(null, [{ ...address }]);
          else callback(null, address.address, address.family);
        };
        const options: RequestOptions = {
          protocol: url.protocol,
          hostname: url.hostname.replace(/^\[(.*)\]$/, "$1"),
          ...(url.port === "" ? {} : { port: Number(url.port) }),
          path: `${url.pathname}${url.search}`,
          method: request.method,
          headers,
          signal: request.signal,
          ...(address === undefined ? {} : { lookup }),
        };
        const outgoing =
          url.protocol === "https:"
            ? https.request(options, onAnswer)
            : http.request(options, onAnswer);
        outgoing.on("error", (error) => {
          reject(request.signal.aborted ? (request.signal.reason as unknown) : error);
        });
        outgoing.end(body);
      });
    },
  };
}
