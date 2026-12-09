/**
 * Stackra file contract:
 * Purpose: unit tests of `answerWorkerCall`: an `OPTIONS` preflight is 204 with the CORS headers of `CorsConfig`; an
 *          answer keeps the route's own `Vary` and gets `Origin` appended and the allowed origin echoed; a signed-in
 *          request's answer is `private, no-store`; the route's `execute` gets the parsed input, the request container
 *          and the guarded request; a raw route's body is not parsed; a throw that is not a refusal is answered 500
 *          `internal` with the invocation's correlation id and reported once to the container's reporter; a container
 *          with no `CorsConfig` is answered 500 with no CORS headers.
 * Boundary: test only; a container booted by `bootApp` from a hand-written wiring.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 1); ADR 0325 (rule 22); ADR 0140.
 */
import { Driver, Module } from "@stackra/container";
import type { Container, Wiring } from "@stackra/container";
import { ErrorReporter } from "@stackra/errors/contracts";
import type { ErrorReportContext } from "@stackra/errors/contracts";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { CorsConfig } from "#config/cors.config";
import { HttpConfig } from "#config/http.config";
import { VisitorConfig } from "#config/visitor.config";
import { bootApp } from "#core/functions/boot-app.function";
import { answerWorkerCall } from "#worker/functions/answer-worker-call.function";
import type { WorkerInvocation } from "#worker/types/worker-invocation.type";
import type { WorkerRoute } from "#worker/types/worker-route.type";

/** Keeps what was reported and its context. */
class RecordingReporterDriver extends Driver(ErrorReporter) {
  static readonly reports: { readonly error: unknown; readonly context?: ErrorReportContext }[] =
    [];

  report(error: unknown, context?: ErrorReportContext): void {
    RecordingReporterDriver.reports.push({ error, ...(context === undefined ? {} : { context }) });
  }
}

class NotesModule extends Module({}) {}

/** A container over `configs`, allowing `https://app.test` as an origin. */
async function containerOf(configs: NonNullable<Wiring["config"]>): Promise<Container> {
  const { container } = await bootApp(
    {
      member: "notes",
      root: NotesModule,
      modules: { notes: { exports: [], dependsOn: [], type: NotesModule } },
      config: configs,
      drivers: [
        {
          port: ErrorReporter,
          candidates: { memory: () => Promise.resolve(RecordingReporterDriver) },
        },
      ],
    },
    { env: { STACKRA_CORS_ALLOWED_ORIGINS: '["https://app.test"]' } },
  );
  return container.forRequest();
}

const CONFIGS: NonNullable<Wiring["config"]> = [
  { key: "app.cors", provide: CorsConfig },
  { key: "app.http", provide: HttpConfig },
  { key: "app.visitor", provide: VisitorConfig },
];

const invocation: WorkerInvocation = {
  kind: "fetch",
  env: {},
  ctx: { waitUntil: () => undefined, passThroughOnException: () => undefined, props: {} },
  correlationId: "req-worker-1",
};

/** An anonymous route whose answer `execute` decides. */
const routeOf = (
  execute: WorkerRoute["execute"],
  extra: Partial<WorkerRoute> = {},
): WorkerRoute => ({
  method: "POST",
  path: "/notes/:noteId",
  anonymous: true,
  execute,
  ...extra,
});

describe("answerWorkerCall", () => {
  beforeEach(() => {
    RecordingReporterDriver.reports.length = 0;
  });

  it("answers a preflight with 204 and the CORS headers", async () => {
    const container = await containerOf(CONFIGS);
    const route = routeOf(() => Promise.resolve(null));
    const answer = await answerWorkerCall(
      new Request("https://api.test/notes/n_1", {
        method: "OPTIONS",
        headers: { origin: "https://app.test", "access-control-request-method": "POST" },
      }),
      { route, params: { noteId: "n_1" } },
      container,
      invocation,
    );
    expect(answer.status).toBe(204);
    expect(answer.headers.get("access-control-allow-origin")).toBe("https://app.test");
  });

  it("hands execute the parsed input and merges CORS over the route's own Vary", async () => {
    const container = await containerOf(CONFIGS);
    const seen: unknown[] = [];
    const route = routeOf((received, input, _actor, request) => {
      seen.push(input, received === container, request.method);
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          headers: { vary: "Accept-Language", "content-type": "application/json" },
        }),
      );
    });
    const answer = await answerWorkerCall(
      new Request("https://api.test/notes/n_1", {
        method: "POST",
        headers: { origin: "https://app.test", "content-type": "application/json" },
        body: JSON.stringify({ title: "Hi", noteId: "forged" }),
      }),
      { route, params: { noteId: "n_1" } },
      container,
      invocation,
    );
    expect(answer.status).toBe(200);
    // the path wins over the body, so the caller cannot name another note
    expect(seen).toEqual([{ title: "Hi", noteId: "n_1" }, true, "POST"]);
    expect(answer.headers.get("vary")).toBe("Accept-Language, Origin");
    expect(answer.headers.get("access-control-allow-origin")).toBe("https://app.test");
    expect(answer.headers.get("cache-control")).toBeNull();
    // The default security headers of every API answer (STA-3979 F2).
    expect(answer.headers.get("x-content-type-options")).toBe("nosniff");
    expect(answer.headers.get("x-frame-options")).toBe("DENY");
    expect(answer.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("marks a signed-in request's answer private, no-store", async () => {
    const container = await containerOf(CONFIGS);
    const route = routeOf(() => Promise.resolve({ ok: true }), {
      method: "GET",
      path: "/health-of-cookies",
    });
    const answer = await answerWorkerCall(
      new Request("https://api.test/health-of-cookies", { headers: { cookie: "a=b" } }),
      { route, params: {} },
      container,
      invocation,
    );
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
  });

  it("does not parse a raw route's body", async () => {
    const container = await containerOf(CONFIGS);
    const inputs: unknown[] = [];
    const route = routeOf(
      (_container, input, _actor, request) => {
        inputs.push(input);
        return request.text().then((text) => new Response(text));
      },
      { method: "*", path: "/hooks/*", raw: true },
    );
    const answer = await answerWorkerCall(
      new Request("https://api.test/hooks/stripe", { method: "POST", body: "not json" }),
      { route, params: { rest: "stripe" } },
      container,
      invocation,
    );
    expect(await answer.text()).toBe("not json");
    expect(inputs).toEqual([{}]);
  });

  it("answers a non-refusal throw with 500 internal and the invocation's correlation id, reported once", async () => {
    const container = await containerOf(CONFIGS);
    const failure = new Error("database exploded");
    const route = routeOf(() => Promise.reject(failure));
    const answer = await answerWorkerCall(
      new Request("https://api.test/notes/n_1", { method: "POST", body: "{}" }),
      { route, params: { noteId: "n_1" } },
      container,
      invocation,
    );
    expect(answer.status).toBe(500);
    expect(await answer.json()).toEqual({
      code: "internal",
      category: "internal",
      retryable: false,
      correlationId: "req-worker-1",
    });
    expect(RecordingReporterDriver.reports).toEqual([
      { error: failure, context: { correlationId: "req-worker-1" } },
    ]);
  });

  it("answers 500 with no CORS headers when no CorsConfig is bound", async () => {
    const container = await containerOf([{ key: "app.http", provide: HttpConfig }]);
    const answer = await answerWorkerCall(
      new Request("https://api.test/notes/n_1", {
        method: "POST",
        headers: { origin: "https://app.test" },
        body: "{}",
      }),
      { route: routeOf(() => Promise.resolve(null)), params: { noteId: "n_1" } },
      container,
      invocation,
    );
    expect(answer.status).toBe(500);
    expect(answer.headers.get("vary")).toBeNull();
    expect(RecordingReporterDriver.reports).toHaveLength(1);
  });
});
