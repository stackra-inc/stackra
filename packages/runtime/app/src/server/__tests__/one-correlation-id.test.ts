/**
 * Stackra file contract:
 * Purpose: the contract test of the correlation spine (STA-3949, ADR 0147 amendment of 2026-12-09): one request
 *          carries one id from the edge to the outbox. Through the product API gateway (the module gen writes, its
 *          service binding answered by `serveGuardedCall` and the real `ActionPipeline`, exactly as a generated route
 *          wires it: the call's correlation id passed as `callId`), and straight from an edge-signed request (the real
 *          `EdgeHeaderGuard`), the same id is the answer's `x-request-id`, the pipeline span's `correlationId` and
 *          `requestId`, the log record's `requestId` (and its `traceId` is the span's), the error envelope's
 *          `correlationId`, the audit event's `callId` and the outbox row's `meta.correlationId`.
 * Boundary: test only, in process: the gateway is imported from the module `emitGatewayWorker` writes, the logger is
 *           the real channel driver over an array reporter, the tracer the real OTLP driver over a stubbed `fetch`,
 *           and the outbox a recording `EventOutbox` behind the real `OutboxAuditTrailDriver`. A queued hop keeping the
 *           id is `correlationIdOfBatch`'s and `InboxService`'s; the trace context of an async hop is STA-3951's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0140 (decision
 *                     1); ADR 0141 (decision 2); ADR 0437; STA-3949.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { Action, ActionPipeline, Idempotency, OutboxAuditTrailDriver } from "@stackra/actions";
import { AccessControl, AuditTrail } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { type AnyClass, type Container, Driver } from "@stackra/container";
import { ActorKind, Clock, Logger, REQUEST_ID_HEADER, Tracer } from "@stackra/contracts";
import { ForbiddenError } from "@stackra/errors";
import { EventOutbox } from "@stackra/events/contracts";
import type { RecordedEvent } from "@stackra/events/contracts";
import { emitGatewayWorker } from "@stackra/gen";
import { ChannelLoggerDriver, LoggingConfig, OtlpConfig, OtlpTracerDriver } from "@stackra/logger";
import { LogReporter } from "@stackra/logger/contracts";
import type { LogRecord } from "@stackra/logger/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EdgeHeader } from "#contracts/enums/edge-header.enum";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";
import { MemoryEdgeNonceStoreDriver } from "#server/drivers/memory-edge-nonce-store.driver";
import { MemoryEdgeSigningKeysDriver } from "#server/drivers/memory-edge-signing-keys.driver";
import { serveGuardedCall } from "#server/functions/serve-guarded-call.function";
import { EdgeHeaderGuard } from "#server/services/edge-header.guard";

const SECRET = "edge-secret";

class FixedClock extends Clock {
  now(): Date {
    return new Date("2026-12-09T09:00:00.000Z");
  }
}

class NoSecrets extends SecretStore {
  get(): string | undefined {
    return undefined;
  }
}

/** Keeps every log record. */
class ArrayReporter extends LogReporter {
  readonly records: LogRecord[] = [];

  report(record: LogRecord): void {
    this.records.push(record);
  }
}

/** Keeps every outbox row. */
class RecordingOutbox extends Driver(EventOutbox) {
  readonly rows: RecordedEvent[] = [];

  async write(records: readonly RecordedEvent[]): Promise<void> {
    this.rows.push(...records);
  }
}

/** Allows every call: the permission step is not what this test proves. */
class AllowAll extends Driver(AccessControl) {
  async require(): Promise<void> {}

  async authorize(): Promise<void> {}
}

/** The logger every action of this test writes through. */
let logger: ChannelLoggerDriver;

/** Places an order: logs one line, and refuses when asked to. */
class PlaceOrderAction extends Action({
  key: "orders.order.place",
  actors: [ActorKind.Anonymous],
  idempotency: Idempotency.Never,
}) {
  async handle(input: { readonly refuse?: boolean }): Promise<{ placed: boolean }> {
    logger.info("orders.order_placed", { lines: 1 });
    if (input.refuse === true) throw ForbiddenError.create();
    return { placed: true };
  }
}

/** One wired service: its pipeline's ports and what they recorded. */
interface Service {
  readonly reporter: ArrayReporter;
  readonly outbox: RecordingOutbox;
  readonly serve: (request: Request, path: string, guard?: EdgeHeaderGuard) => Promise<Response>;
}

/** No container chain: an anonymous call resolves no scope. */
const NO_CHAIN = {
  has: () => false,
  get: () => {
    throw new Error("this test binds nothing");
  },
} as unknown as Pick<Container, "get" | "has">;

/** The service behind the gateway: the real guarded call and pipeline, wired as a generated route wires them. */
function service(tracer: OtlpTracerDriver): Service {
  const reporter = new ArrayReporter();
  const outbox = new RecordingOutbox();
  logger = new ChannelLoggerDriver(buildConfig(LoggingConfig), reporter, new FixedClock());
  const bindings = new Map<AnyClass, object>([
    [AccessControl, new AllowAll()],
    [AuditTrail, new OutboxAuditTrailDriver(outbox)],
    [Logger, logger],
    [Tracer, tracer],
    [PlaceOrderAction, new PlaceOrderAction()],
  ]);
  const resolver = {
    has: (token: AnyClass) => bindings.has(token),
    get: <U extends object>(token: AnyClass<U>) => bindings.get(token) as U,
  };
  const serve = (request: Request, path: string, guard?: EdgeHeaderGuard) =>
    serveGuardedCall({
      container: NO_CHAIN,
      request,
      path,
      maxBodyBytes: 1024,
      anonymous: true,
      action: PlaceOrderAction,
      guard: async (guarded) => guard?.check(guarded),
      authenticate: async () => {
        throw new Error("an anonymous call authenticates nothing");
      },
      // the generated route's body (gen emitWorkerRoutes / emitEncoreApi): the call's correlation id is its callId
      execute: (input, actor, _guarded, call, callId) =>
        new ActionPipeline(resolver).execute(PlaceOrderAction, input as never, {
          actor,
          ...call,
          callId,
        }),
    });
  return { reporter, outbox, serve };
}

/** The product's API gateway, written by gen, with the orders service mounted at `/orders`. */
async function gateway(): Promise<{
  fetch: (request: Request, env: Record<string, unknown>) => Promise<Response>;
}> {
  const folder = mkdtempSync(join(tmpdir(), "stackra-correlation-"));
  const file = join(folder, "gateway.mjs");
  writeFileSync(
    file,
    emitGatewayWorker({
      services: [
        {
          member: "orders",
          mount: "/orders",
          binding: "SVC_ORDERS",
          probes: { health: "/healthz", ready: "/readyz" },
          routes: [
            { method: "POST", path: "/", endpoint: "orders.order.place@1", anonymous: true },
          ],
        },
      ],
    }).content,
  );
  return (
    (await import(/* @vite-ignore */ pathToFileURL(file).href)) as {
      default: { fetch: (request: Request, env: Record<string, unknown>) => Promise<Response> };
    }
  ).default;
}

/** Every span the tracer sent, with its attributes as a plain record. */
function spans(
  fetch: ReturnType<typeof vi.fn>,
): { traceId: string; attributes: Record<string, unknown> }[] {
  return fetch.mock.calls.flatMap((call) => {
    const body = JSON.parse(String((call[1] as RequestInit).body)) as {
      resourceSpans: {
        scopeSpans: {
          spans: {
            traceId: string;
            attributes: { key: string; value: Record<string, unknown> }[];
          }[];
        }[];
      }[];
    };
    return body.resourceSpans.flatMap((resource) =>
      resource.scopeSpans.flatMap((scope) =>
        scope.spans.map((span) => ({
          traceId: span.traceId,
          attributes: Object.fromEntries(
            span.attributes.map(({ key, value }) => [key, Object.values(value)[0]]),
          ),
        })),
      ),
    );
  });
}

/** Asserts that `id` is the one id of the call `wired` just served, on every record it left. */
async function expectOneId(
  id: string,
  wired: Service,
  tracer: OtlpTracerDriver,
  fetch: ReturnType<typeof vi.fn>,
): Promise<void> {
  await tracer.flush();
  const [span] = spans(fetch);
  expect(span?.attributes["correlationId"]).toBe(id);
  expect(span?.attributes["requestId"]).toBe(id);
  const line = wired.reporter.records.find((record) => record.event === "orders.order_placed");
  expect(line?.requestId).toBe(id);
  expect(line?.traceId).toBe(span?.traceId);
  const [row] = wired.outbox.rows;
  expect(row?.meta.correlationId).toBe(id);
  expect((row?.event as unknown as { callId?: string } | undefined)?.callId).toBe(id);
}

let fetch: ReturnType<typeof vi.fn>;
let tracer: OtlpTracerDriver;

beforeEach(() => {
  fetch = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  tracer = new OtlpTracerDriver(
    buildConfig(OtlpConfig, {
      values: { endpoint: "https://otlp.example.test", serviceName: "orders" },
    }),
    new NoSecrets(),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("one correlation id from the edge to the outbox", () => {
  it("keeps the edge's x-request-id through the gateway, the service, the span, the log line and the outbox", async () => {
    const wired = service(tracer);
    const api = await gateway();
    const id = "req_edge_7f3a";
    const answer = await api.fetch(
      new Request("https://api.shop.example.test/orders", {
        method: "POST",
        headers: { [REQUEST_ID_HEADER]: id, "content-type": "application/json" },
        body: "{}",
      }),
      { SVC_ORDERS: { fetch: (request: Request) => wired.serve(request, "/") } },
    );
    expect(answer.status).toBe(200);
    expect(answer.headers.get(REQUEST_ID_HEADER)).toBe(id);
    await expectOneId(id, wired, tracer, fetch);
  });

  it("answers a refusal with an envelope that names the same id as the client's header and the records", async () => {
    const wired = service(tracer);
    const api = await gateway();
    const id = "req_edge_refused";
    const answer = await api.fetch(
      new Request("https://api.shop.example.test/orders", {
        method: "POST",
        headers: { [REQUEST_ID_HEADER]: id, "content-type": "application/json" },
        body: '{"refuse":true}',
      }),
      { SVC_ORDERS: { fetch: (request: Request) => wired.serve(request, "/") } },
    );
    expect(answer.status).toBe(403);
    expect(answer.headers.get(REQUEST_ID_HEADER)).toBe(id);
    expect(await answer.json()).toMatchObject({ code: "forbidden", correlationId: id });
    await expectOneId(id, wired, tracer, fetch);
  });

  it("keeps the id of an edge-signed request (both header names, one release) through the guard to the outbox", async () => {
    const wired = service(tracer);
    const keys = new MemoryEdgeSigningKeysDriver();
    keys.secrets = [SECRET];
    const guard = new EdgeHeaderGuard(keys, new MemoryEdgeNonceStoreDriver());
    const id = "0b1c4f9e-edge-minted";
    const body = "{}";
    const input = {
      scope: null,
      product: "shop",
      surface: "console",
      realm: "customer",
      requestId: id,
      timestamp: Math.floor(Date.now() / 1000),
      method: "POST",
      path: "/orders",
      bodyHash: createHash("sha256").update(body).digest("hex"),
    };
    const signed = new Request("https://origin.example.test/orders", {
      method: "POST",
      headers: {
        [EdgeHeader.Product]: input.product,
        [EdgeHeader.Surface]: input.surface,
        [EdgeHeader.Realm]: input.realm,
        [EdgeHeader.RequestId]: id,
        [EdgeHeader.LegacyRequestId]: id,
        [EdgeHeader.Timestamp]: String(input.timestamp),
        [EdgeHeader.Signature]: await signEdgeRequest(input, SECRET),
      },
      body,
    });
    const answer = await wired.serve(signed, "/orders", guard);
    expect(answer.status).toBe(200);
    await expectOneId(id, wired, tracer, fetch);
  });
});
