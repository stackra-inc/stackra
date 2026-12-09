/**
 * Stackra file contract:
 * Purpose: unit tests of `runController`, the guard every generated adapter puts in front of a raw `Controller`
 *          (STA-3980 F1): a public controller runs as before; a permission-guarded one refuses a visitor (401) and an
 *          unlisted actor kind (403), asks `AccessControl` for its permission where the caller acts (tenant A's user is
 *          checked in Acme, never anywhere else), refuses when the permission is not held, fails closed with no
 *          `AccessControl` bound, and runs `handle` inside the caller's `CallIsolation` (read-only for GET); a class with
 *          no guard is refused 403 at run time.
 * Boundary: test only; the scope chain is the shared scoped fixture, and `AccessControl` and `CallIsolation` are
 *           recording stand-ins, so this proves the order and the arguments, not IAM's own decision.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (amendment of 2026-12-09: guarded raw controllers); ADR 0138;
 *                     ADR 0495; security-tenancy-isolation-test (tenant B never reaches tenant A); STA-3980.
 */
import { AccessControl, CallIsolation } from "@stackra/actions/contracts";
import type { CallDescriptor } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { ErrorKind, ForbiddenError, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { Controller } from "#server/bases/controller.base";
import { A_USER, ACME, scopedContainer } from "#server/__tests__/fixtures/scoped-service.fixture";
import { runController } from "#server/functions/run-controller.function";

/** A controller only a user holding `orders.order.stream` reaches. */
class OrderStreamController extends Controller({
  path: "/orders/stream",
  permission: "orders.order.stream",
}) {
  /** Whether `handle` ran inside the isolation stand-in. */
  isolated = false;

  handle(): Promise<Response> {
    return Promise.resolve(new Response(this.isolated ? "isolated" : "bare"));
  }
}

/** A controller a visitor may reach too, with the same permission for signed-in callers. */
class PreviewController extends Controller({
  path: "/orders/preview",
  permission: "orders.order.preview",
  actors: [ActorKind.User, ActorKind.Anonymous],
}) {
  handle(): Promise<Response> {
    return Promise.resolve(new Response("preview"));
  }
}

/** A public controller: it checks its own one-time token. */
class RoomController extends Controller({
  path: "/realtime/room",
  public: { reason: "a one-time room token in the query" },
}) {
  handle(request: Request): Promise<Response> {
    return Promise.resolve(new Response(new URL(request.url).searchParams.get("token")));
  }
}

/** A controller that bypassed the type and gen: no guard at all. */
const UnguardedController = Controller({ path: "/open" } as never);

/** An `AccessControl` that records each call and allows only `held` permissions. */
class RecordingAccessControl extends AccessControl {
  readonly calls: CallDescriptor[] = [];

  constructor(private readonly held: readonly string[]) {
    super();
  }

  require(call: CallDescriptor): Promise<void> {
    this.calls.push(call);
    if (call.permission !== undefined && this.held.includes(call.permission))
      return Promise.resolve();
    return Promise.reject(ForbiddenError.create());
  }

  authorize(): Promise<void> {
    return Promise.resolve();
  }
}

/** A `CallIsolation` that records its runs and marks the controller as isolated while `work` runs. */
class RecordingIsolation extends CallIsolation {
  readonly runs: { actor: Actor; scope: unknown; readOnly: boolean }[] = [];

  constructor(private readonly controller: OrderStreamController) {
    super();
  }

  async run<T>(
    actor: Actor,
    scope: ScopeRef | readonly ScopeRef[] | undefined,
    work: () => Promise<T>,
    options: { readonly readOnly: boolean },
  ): Promise<T> {
    this.runs.push({ actor, scope, readOnly: options.readOnly });
    this.controller.isolated = true;
    try {
      return await work();
    } finally {
      this.controller.isolated = false;
    }
  }
}

/** A visitor without a session. */
const VISITOR: Actor = { kind: ActorKind.Anonymous, id: "anon_01j9z3k4m5n6p7q8r9s0t1v2w3" };

/** A service caller, which the stream controller does not list. */
const SERVICE: Actor = { kind: ActorKind.Service, id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w3" };

/** A call container: the scoped fixture's chain, plus the controllers and the given ports. */
function containerWith(ports: ReadonlyMap<unknown, object>): {
  readonly container: Pick<Container, "get" | "has">;
  readonly stream: OrderStreamController;
} {
  const scoped = scopedContainer(undefined);
  const stream = new OrderStreamController();
  const own = new Map<unknown, object>([
    [OrderStreamController, stream],
    [PreviewController, new PreviewController()],
    [RoomController, new RoomController()],
    [UnguardedController, new (UnguardedController as unknown as new () => object)()],
  ]);
  // `ports` is read live, so a case may bind the isolation after it has the controller instance.
  const local = (token: unknown): object | undefined => ports.get(token) ?? own.get(token);
  return {
    stream,
    container: {
      has: (token: unknown) => local(token) !== undefined || scoped.has(token as never),
      get: (token: unknown) => local(token) ?? scoped.get(token as never),
    } as Pick<Container, "get" | "has">,
  };
}

/** A GET request on `path`. */
const get = (path: string): Request => new Request(`http://encore${path}`);

/** The refusal kind `promise` rejects with. */
async function refusalOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return isRefusal(error) ? error.kind : "not a refusal";
  }
  return undefined;
}

describe(runController, () => {
  it("runs a public controller as it is, for any caller", async () => {
    const { container } = containerWith(new Map());
    const answer = await runController(
      container,
      RoomController,
      VISITOR,
      get("/realtime/room?token=t1"),
      undefined,
    );
    await expect(answer.text()).resolves.toBe("t1");
  });

  it("refuses a visitor of a controller that needs a session (401) and an unlisted kind (403)", async () => {
    const access = new RecordingAccessControl(["orders.order.stream"]);
    const { container } = containerWith(new Map([[AccessControl, access]]));
    await expect(
      refusalOf(
        runController(container, OrderStreamController, VISITOR, get("/orders/stream"), undefined),
      ),
    ).resolves.toBe(ErrorKind.Unauthenticated);
    await expect(
      refusalOf(
        runController(container, OrderStreamController, SERVICE, get("/orders/stream"), undefined),
      ),
    ).resolves.toBe(ErrorKind.Forbidden);
    // neither reached the permission check
    expect(access.calls).toHaveLength(0);
  });

  it("checks the permission where the caller acts and runs handle inside its isolation, read-only for GET", async () => {
    const access = new RecordingAccessControl(["orders.order.stream"]);
    const ports = new Map<unknown, object>([[AccessControl, access]]);
    const { container, stream } = containerWith(ports);
    const isolation = new RecordingIsolation(stream);
    ports.set(CallIsolation, isolation);
    const answer = await runController(
      container,
      OrderStreamController,
      A_USER,
      get("/orders/stream"),
      undefined,
    );
    await expect(answer.text()).resolves.toBe("isolated");
    expect(access.calls).toHaveLength(1);
    expect(access.calls[0]).toMatchObject({
      permission: "orders.order.stream",
      actor: A_USER,
      kind: "query",
      key: "controller.OrderStreamController",
      scope: { id: ACME.id, path: ACME.path },
    });
    expect(isolation.runs).toEqual([
      { actor: A_USER, scope: { id: ACME.id, path: ACME.path }, readOnly: true },
    ]);
  });

  it("opens a writable isolation for a POST", async () => {
    const access = new RecordingAccessControl(["orders.order.stream"]);
    const ports = new Map<unknown, object>([[AccessControl, access]]);
    const { container, stream } = containerWith(ports);
    const isolation = new RecordingIsolation(stream);
    ports.set(CallIsolation, isolation);
    await runController(
      container,
      OrderStreamController,
      A_USER,
      new Request("http://encore/orders/stream", { method: "POST" }),
      undefined,
    );
    expect(isolation.runs[0]?.readOnly).toBe(false);
    expect(access.calls[0]?.kind).toBe("action");
  });

  it("refuses a caller without the permission, before handle runs", async () => {
    const access = new RecordingAccessControl([]);
    const ports = new Map<unknown, object>([[AccessControl, access]]);
    const { container, stream } = containerWith(ports);
    const isolation = new RecordingIsolation(stream);
    ports.set(CallIsolation, isolation);
    await expect(
      refusalOf(
        runController(container, OrderStreamController, A_USER, get("/orders/stream"), undefined),
      ),
    ).resolves.toBe(ErrorKind.Forbidden);
    expect(isolation.runs).toHaveLength(0);
  });

  it("lets a listed visitor in, still through AccessControl", async () => {
    const access = new RecordingAccessControl(["orders.order.preview"]);
    const { container } = containerWith(new Map([[AccessControl, access]]));
    const answer = await runController(
      container,
      PreviewController,
      VISITOR,
      get("/orders/preview"),
      undefined,
    );
    await expect(answer.text()).resolves.toBe("preview");
    expect(access.calls[0]?.actor).toBe(VISITOR);
  });

  it("fails closed when no AccessControl is bound", async () => {
    const { container } = containerWith(new Map());
    await expect(
      runController(container, OrderStreamController, A_USER, get("/orders/stream"), undefined),
    ).rejects.toThrow(/bind an AccessControl driver/);
  });

  it("refuses a controller with no guard at run time", async () => {
    const { container } = containerWith(new Map());
    await expect(
      refusalOf(
        runController(container, UnguardedController as never, A_USER, get("/open"), undefined),
      ),
    ).resolves.toBe(ErrorKind.Forbidden);
  });
});
