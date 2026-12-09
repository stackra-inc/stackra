/**
 * Stackra file contract:
 * Purpose: unit tests of `openApiOf`: one operation per endpoint with its path and query parameters, body, responses,
 *          refusal reference and `x-stackra-*` extensions, `auth: false` as an empty security list, the manifest's
 *          shapes as components with rewritten references, a stream action as `text/event-stream`, an object query
 *          field of a two-argument read as one JSON parameter, a deterministic projection, and a `@Deprecated` action
 *          and field as OpenAPI's `deprecated` with their sunset (STA-2836), and a snapshot of the RFC 9457 problem
 *          schema and the per-kind refusal responses read from the one error table (STA-3952).
 * Boundary: test only; projects the manifest built from the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 10); ADR 0158; ADR 0140; ADR 0131 (decision 4);
 *                     ADR 0260 (decision 4, amendment of 2026-11-30); ADR 0232 (amendment of 2026-12-09).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
import { buildManifest } from "#core/functions/build-manifest.function";
import { openApiOf } from "#core/functions/open-api-of.function";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { DEPRECATED_COMMERCE_IR } from "#core/__tests__/fixtures/deprecated-commerce-ir.fixture";

/** An OpenAPI parameter's `content` that carries `schema` as one JSON value. */
function json(schema: unknown): { content: { "application/json": { schema: unknown } } } {
  return { content: { "application/json": { schema } } };
}

describe("openApiOf", () => {
  const { manifest } = buildManifest(COMMERCE_IR);
  const document = openApiOf(manifest);

  it("carries the header and the components", () => {
    expect(document.openapi).toBe("3.1.0");
    expect(document.$comment.startsWith(GENERATED_NOTICE)).toBe(true);
    expect(document.info).toEqual({
      title: "@acme/service-commerce",
      version: "1.2.0",
      "x-stackra-member": "commerce",
    });
    expect(document.components.schemas["orders.ListOrdersOutput"]).toMatchObject({
      properties: {
        items: { type: "array", items: { $ref: "#/components/schemas/orders.OrderView" } },
      },
    });
    expect(Object.keys(document.components.responses)).toHaveLength(10);
  });

  it("snapshots the problem schema and the per-kind responses (STA-3952)", () => {
    // The OpenAPI side of the one error table: a change to a kind's status, title or the problem's members shows here.
    expect({
      schema: document.components.schemas["StackraProblem"],
      responses: document.components.responses,
    }).toMatchSnapshot();
  });

  it("sends an object query field of a two-argument read as one JSON parameter", () => {
    const [first] = manifest.actions ?? [];
    if (first === undefined) throw new Error("the fixture has no action");
    const read = {
      ...first,
      key: "orders.customer.stats@1",
      endpoint: { method: "GET", path: "/app/customers/:customerId/stats" },
      input: {
        type: "object",
        required: ["customerId", "filters"],
        properties: {
          customerId: { type: "string" },
          filters: { $ref: "#/schemas/orders.StatsFilters" },
          totals: { type: "object", properties: { net: { type: "boolean" } } },
          ids: { type: "array", items: { type: "string" } },
          limit: { type: "integer" },
        },
      },
    };
    const twoArguments = {
      ...manifest,
      actions: [read],
      schemas: {
        ...(manifest.schemas as Record<string, unknown>),
        "orders.StatsFilters": { type: "object", properties: { from: { type: "string" } } },
      },
    } as unknown as StackraManifest;
    expect(
      openApiOf(twoArguments).paths["/app/customers/{customerId}/stats"]?.["get"],
    ).toMatchObject({
      parameters: [
        { name: "customerId", in: "path", required: true, schema: { type: "string" } },
        {
          name: "filters",
          in: "query",
          required: true,
          ...json({ $ref: "#/components/schemas/orders.StatsFilters" }),
        },
        {
          name: "totals",
          in: "query",
          required: false,
          ...json({ type: "object", properties: { net: { type: "boolean" } } }),
        },
        { name: "ids", in: "query", required: false, schema: { type: "array" } },
        { name: "limit", in: "query", required: false, schema: { type: "integer" } },
      ],
    });
  });

  it("projects an action with a path parameter and a body", () => {
    expect(document.paths["/app/orders/{orderId}/cancel"]?.["put"]).toMatchObject({
      operationId: "orders_order_cancel",
      tags: ["orders"],
      "x-stackra-action": "orders.order.cancel@1",
      "x-stackra-permission": "orders.order.cancel",
      "x-stackra-risk": "L2",
      "x-stackra-idempotency": "required",
      "x-stackra-refusals": ["order_not_cancellable"],
      parameters: [
        {
          name: "orderId",
          in: "path",
          required: true,
          schema: { type: "string", pattern: "^ord_[0-9A-Za-z]{26}$" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": { schema: { $ref: "#/components/schemas/orders.CancelOrderInput" } },
        },
      },
      responses: {
        "200": {
          description: "OK",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/orders.CancelOrderOutput" },
            },
          },
        },
        "400": { $ref: "#/components/responses/Validation" },
        "401": { $ref: "#/components/responses/Unauthenticated" },
        "402": { $ref: "#/components/responses/EntitlementRequired" },
        "403": { $ref: "#/components/responses/Forbidden" },
        "404": { $ref: "#/components/responses/NotFound" },
        "409": { $ref: "#/components/responses/Conflict" },
        "412": { $ref: "#/components/responses/FailedPrecondition" },
        "429": { $ref: "#/components/responses/RateLimited" },
        "503": { $ref: "#/components/responses/Unavailable" },
        "500": { $ref: "#/components/responses/Internal" },
      },
    });
  });

  it("projects a query with query parameters and a public endpoint", () => {
    expect(document.paths["/app/orders"]?.["get"]).toMatchObject({
      parameters: [
        { name: "cursor", in: "query", required: false, schema: { type: "string" } },
        {
          name: "limit",
          in: "query",
          required: false,
          schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        },
      ],
    });
    expect(document.paths["/app/orders"]?.["get"]).not.toHaveProperty("requestBody");
    const open = openApiOf({
      ...manifest,
      actions: (manifest.actions ?? []).map((action) => ({ ...action, anonymous: true })),
    });
    expect(open.paths["/app/orders"]?.["get"]).toMatchObject({ security: [] });
  });

  it("answers a stream action as text/event-stream (G1b)", () => {
    const streamed = {
      ...manifest,
      actions: (manifest.actions ?? []).map((action) =>
        action["key"] === "orders.order.cancel@1" ? { ...action, stream: true } : action,
      ),
    };
    const operation = openApiOf(streamed).paths["/app/orders/{orderId}/cancel"]?.["put"] as {
      readonly responses: Record<string, { readonly content?: Record<string, unknown> }>;
    };
    expect(Object.keys(operation.responses["200"]?.content ?? {})).toEqual(["text/event-stream"]);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(openApiOf(manifest))).toBe(JSON.stringify(document));
  });
  it("marks a deprecated action and field, with the sunset and replacement (STA-2836)", () => {
    const deprecated = openApiOf(buildManifest(DEPRECATED_COMMERCE_IR).manifest);
    expect(deprecated.paths["/app/orders/{orderId}/cancel"]?.["put"]).toMatchObject({
      deprecated: true,
      "x-stackra-sunset": "2.0.0",
      "x-stackra-replacement": "orders.order.cancel@2",
    });
    expect(document.paths["/app/orders/{orderId}/cancel"]?.["put"]).not.toHaveProperty(
      "deprecated",
    );
    expect(deprecated.components.schemas["orders.OrderView"]).toMatchObject({
      properties: { note: { deprecated: true, "x-stackra-sunset": "2027-05-26" } },
    });
  });
});
