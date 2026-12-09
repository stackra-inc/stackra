/**
 * Stackra file contract:
 * Purpose: the egress test fixtures: a fixed clock, a sandbox config built from values, a gateway over the memory
 *          credential and audit drivers, a task policy, and a stand-in global `fetch` that records each call and
 *          answers from a queue.
 * Boundary: test only; shared by the gateway, fetch proxy and egress proxy tests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement and fixtures); ADR 0269.
 */
import { buildConfig } from "@stackra/config";
import { Clock } from "@stackra/contracts";
import { vi } from "vitest";

import type { EgressPolicy } from "#contracts/index";
import { SandboxConfig } from "#config/sandbox.config";
import { MemoryEgressAuditSinkDriver } from "#core/drivers/memory-egress-audit-sink.driver";
import { MemoryEgressCredentialSourceDriver } from "#core/drivers/memory-egress-credential-source.driver";
import { EgressGateway } from "#core/services/egress-gateway.service";

/** A clock stopped at one instant. */
export class FixedClock extends Clock {
  /** Always 2026-12-08T09:00:00Z. */
  now(): Date {
    return new Date("2026-12-08T09:00:00.000Z");
  }
}

/** The sandbox config with `values` over the defaults. */
export const sandboxConfig = (values: Record<string, unknown> = {}): SandboxConfig =>
  buildConfig(SandboxConfig, { values });

/** A task's policy: npm and GitHub, with a GitHub credential. */
export const POLICY: EgressPolicy = {
  scopeId: "ten_42",
  taskId: "task_7",
  sandboxId: "sbx_1",
  actor: "agent_build",
  onBehalfOf: "usr_9",
  allow: ["*.npmjs.org", "api.github.com"],
  credentials: [{ host: "api.github.com", connection: "conn_github" }],
};

/** A gateway over memory drivers, with the drivers to inspect. */
export function egressGateway(values: Record<string, unknown> = {}) {
  const credentials = new MemoryEgressCredentialSourceDriver().set(
    "ten_42",
    "conn_github",
    "api.github.com",
    { Authorization: "Bearer secret-token" },
  );
  const audit = new MemoryEgressAuditSinkDriver();
  const gateway = new EgressGateway(credentials, audit, sandboxConfig(values), new FixedClock());
  return { gateway, credentials, audit };
}

/**
 * One call the stand-in `fetch` saw: the URL and the parts of the `Request` the tests read (`outboundFetch` hands the
 * platform one `Request`), with the header names lower-cased and a body of `undefined` when there was none.
 */
export type SeenFetch = {
  readonly url: string;
  readonly init: {
    readonly method: string;
    readonly redirect: RequestRedirect;
    readonly headers: Record<string, string>;
    readonly body: string | undefined;
    readonly signal: AbortSignal;
  };
};

/** Replaces the global `fetch` with one that records calls and answers `responses` in order. */
export function stubFetch(responses: (() => Response)[]): SeenFetch[] {
  const seen: SeenFetch[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      seen.push({
        url: request.url,
        init: {
          method: request.method,
          redirect: request.redirect,
          headers: Object.fromEntries(request.headers),
          body: request.body === null ? undefined : await request.clone().text(),
          signal: request.signal,
        },
      });
      const next = responses.shift();
      if (next === undefined) throw new TypeError("fetch failed");
      return next();
    }),
  );
  return seen;
}
