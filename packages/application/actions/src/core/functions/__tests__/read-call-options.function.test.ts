/**
 * Stackra file contract:
 * Purpose: unit tests of `readCallOptions`: the shared defaults (version 1, area `app`, `public` for an anonymous-only
 *          call, no interceptors) and every shared refusal, for an action and for a query.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 20 and 21); ADR 0305 (rule 30).
 */
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { Interceptor } from "#core/bases/interceptor.base";
import { readCallOptions } from "#core/functions/read-call-options.function";

class AuditInterceptor extends Interceptor {
  async intercept(_ctx: unknown, next: () => Promise<unknown>): Promise<unknown> {
    return next();
  }
}

const base = { key: "order.list", actors: [ActorKind.User] };

describe(readCallOptions, () => {
  it("applies the shared defaults", () => {
    expect(readCallOptions("Query", base)).toEqual({
      version: 1,
      area: ApiArea.App,
      interceptors: [],
    });
    expect(
      readCallOptions("Action", {
        ...base,
        key: "order.cancel",
        version: 2,
        area: ApiArea.Admin,
        interceptors: [AuditInterceptor],
      }),
    ).toEqual({ version: 2, area: ApiArea.Admin, interceptors: [AuditInterceptor] });
  });

  it("defaults an anonymous-only call to the public area, and any other to app (STA-2650)", () => {
    const anonymous = { ...base, actors: [ActorKind.Anonymous] };
    expect(readCallOptions("Query", anonymous).area).toBe(ApiArea.Public);
    expect(readCallOptions("Query", { ...anonymous, area: ApiArea.App }).area).toBe(ApiArea.App);
    expect(
      readCallOptions("Query", { ...base, actors: [ActorKind.User, ActorKind.Anonymous] }).area,
    ).toBe(ApiArea.App);
  });

  it("refuses a malformed key or actor list", () => {
    expect(() => readCallOptions("Query", { ...base, key: "orders" })).toThrow(/snake_case/);
    expect(() => readCallOptions("Query", { ...base, key: "order.list.all" })).toThrow(TypeError);
    expect(() => readCallOptions("Query", { ...base, actors: [] })).toThrow(TypeError);
    expect(() => readCallOptions("Query", { ...base, actors: ["bot" as ActorKind] })).toThrow(
      RangeError,
    );
  });

  it("refuses an endpoint whose method does not fit the kind", () => {
    expect(() =>
      readCallOptions("Query", {
        ...base,
        endpoint: { method: HttpMethod.Delete, path: "/orders" },
      }),
    ).toThrow(/read with GET, or POST for a body read/);
    expect(() =>
      readCallOptions("Action", { ...base, endpoint: { method: HttpMethod.Get, path: "/orders" } }),
    ).toThrow(/never GET/);
    expect(() =>
      readCallOptions("Query", {
        ...base,
        endpoint: { method: "HEAD" as HttpMethod, path: "/orders" },
      }),
    ).toThrow(RangeError);
    expect(readCallOptions("Query", { ...base, endpoint: false }).version).toBe(1);
  });

  it("takes a query read with POST, whose input travels as a body (STA-2942)", () => {
    const preview = { method: HttpMethod.Post, path: "/app/bookings/preview" };
    expect(readCallOptions("Query", { ...base, endpoint: preview }).area).toBe(ApiArea.App);
    expect(() =>
      readCallOptions("Query", {
        ...base,
        endpoint: { method: HttpMethod.Put, path: "/app/bookings/preview" },
      }),
    ).toThrow(/read with GET, or POST for a body read, not PUT/);
    expect(() =>
      readCallOptions("Query", {
        ...base,
        endpoint: { method: HttpMethod.Patch, path: "/app/bookings/preview" },
      }),
    ).toThrow(TypeError);
  });

  it("refuses a non-interceptor and tool: true without an agent", () => {
    expect(() =>
      readCallOptions("Action", {
        ...base,
        interceptors: [class NotOne {} as unknown as typeof AuditInterceptor],
      }),
    ).toThrow(TypeError);
    expect(() => readCallOptions("Action", { ...base, tool: true })).toThrow(
      /tool_without_agent_actor/,
    );
    expect(() =>
      readCallOptions("Action", { ...base, actors: [ActorKind.ExternalAgent], tool: true }),
    ).not.toThrow();
  });

  it("refuses a query budget that is not a whole number from 1 (STA-1400)", () => {
    expect(() => readCallOptions("Action", { ...base, queryBudget: 0 })).toThrow(RangeError);
    expect(() => readCallOptions("Query", { ...base, queryBudget: 2.5 })).toThrow(/queryBudget/);
    expect(() => readCallOptions("Query", { ...base, queryBudget: 12 })).not.toThrow();
  });
});
