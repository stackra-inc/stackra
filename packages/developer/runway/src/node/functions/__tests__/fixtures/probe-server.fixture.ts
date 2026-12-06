/**
 * Stackra file contract:
 * Purpose: test fixture for the Compose target's readiness check (STA-3273, plan A17): a real HTTP server on
 *          127.0.0.1 and a free port that answers `GET /healthz` and `GET /readyz` as gen's probe routes do
 *          (`answerProbe`: the server app's status and JSON body, `cache-control: no-store`), or with any answer a
 *          case sets, so the check is proved over a real socket rather than a stubbed `fetch`.
 * Boundary: test only; listens on the loopback interface only, on a port the system picks, and closes when the case
 *           calls `close`. No secret, no network beyond loopback.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0190 (health); STA-3273.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/** One answer the server gives on a path: its status, its body text and its headers. */
export type ProbeAnswer = {
  readonly status: number;
  readonly body: string;
  readonly headers?: Readonly<Record<string, string>>;
};

/** The answers gen's probe routes give a healthy app. */
export const HEALTHY: Readonly<Record<string, ProbeAnswer>> = Object.freeze({
  "/healthz": {
    status: 200,
    body: JSON.stringify({ status: "up" }),
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  },
  "/readyz": {
    status: 200,
    body: JSON.stringify({ status: "ready" }),
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  },
});

/**
 * Starts a probe server; any path without an answer gets 404.
 *
 * @param answers - the answer for each path; `HEALTHY` by default. The map is read on each request, so a case may
 *                  change it between checks.
 * @returns the server's port, the requests it saw (method and path) and how to close it.
 */
export async function probeServer(answers: Record<string, ProbeAnswer> = { ...HEALTHY }): Promise<{
  readonly port: number;
  readonly origin: string;
  readonly answers: Record<string, ProbeAnswer>;
  readonly requests: string[];
  readonly close: () => Promise<void>;
}> {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method ?? ""} ${request.url ?? ""}`);
    const answer = answers[request.url ?? ""];
    if (answer === undefined) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(answer.status, { ...answer.headers }).end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    port,
    origin: `http://127.0.0.1:${port}`,
    answers,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error === undefined ? resolve() : reject(error))),
      ),
  };
}
