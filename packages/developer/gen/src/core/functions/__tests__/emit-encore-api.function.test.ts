/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreApi`: a service gets `stackra-encore/<member>/api.ts` with one `api()` per own
 *          action and query that has an endpoint, named by its camel-cased key and version, with the entry's method and
 *          path, typed by its input and output schemas, answered by the `answerCall` helper (`api.raw`, `auth: false` to Encore, the pipeline run with the
 *          verified actor); only an anonymous entry opens to a call with no credential; a controller is a raw `*`
 *          endpoint; an entry with no endpoint gets no adapter, nor a hosted entry unless the host imports its package's root
 *          module, when its actions and controllers get the same adapters; a service that receives webhooks gets two
 *          adapters per Integration path (own and hosted) around `InboundWebhooksController`, anonymous and reading no
 *          credential, even with no action of its own (STA-1955); a package, an app and a service with no such entry get no file.
 *          The service that owns the app's probe routes (`probes: true`, STA-3274) also gets one raw public `GET`
 *          endpoint per probe path, `/healthz` then `/readyz`, answered by `app.probe` outside the call pipeline, even
 *          with no endpoint of its own; a service that does not own them gets none.
 * Boundary: test only; runs on the commerce IR fixture and the manifest `buildManifest` derives from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 21); ADR 0098; STA-2025; STA-2063 (FR-002 to
 *                     FR-006); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreApi } from "#core/functions/emit-encore-api.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";

/** The entry import of a generated stackra-encore/<service>/ file; a constant so validate does not read it as this test's own import. */
const GENERATED_ENTRY = "../../.stackra/entry/server";

/** A query of the commerce module, without input or output. */
function query(name: string, stem: string, options: Record<string, unknown>): DeclaredClass {
  return {
    name,
    kind: "query",
    module: "orders",
    file: `src/modules/orders/queries/${stem}.query.ts`,
    importPath: `#modules/orders/queries/${stem}.query`,
    options,
    deps: [],
    facets: [],
    methods: ["handle"],
    refusals: [],
    statics: {},
    traits: [],
  };
}

/** A schema shape without fields. */
function shape(name: string, module: string, stem: string): ShapeIR {
  const file = `src/modules/${module}/schemas/${stem}.schema.ts`;
  return {
    name,
    kind: "schema",
    module,
    file,
    importPath: `#modules/${module}/schemas/${stem}.schema`,
    fields: [],
    relations: [],
  };
}

/** The two webhook adapters' shared text: `name` on `path`, for `who`'s deliveries to `integration` (STA-1955). */
function webhookAdapter(name: string, path: string, integration: string, who: string): string {
  return [
    `/** ${path}: ${who} webhooks of ${integration}, received raw by InboundWebhooksController. */`,
    `export const ${name} = api.raw(`,
    `  { method: "*", path: "${path}", expose: true, auth: false },`,
    "  (req, resp) =>",
    "    answerCall(req, resp, {",
    `      path: "${path}",`,
    "      anonymous: true,",
    "      raw: true,",
    '      credentials: "ignore",',
    "      execute: (container, _input, _actor, request) => container.get(InboundWebhooksController).handle(request),",
    "    }),",
    ");",
  ].join("\n");
}

describe(emitEncoreApi, () => {
  const ir: MemberIR = {
    ...COMMERCE_IR,
    classes: [
      ...COMMERCE_IR.classes,
      query("CheckHealthQuery", "check-health", {
        key: "health.check",
        actors: ["anonymous", "user"],
      }),
      query("CountOrdersQuery", "count-orders", { key: "order.count", endpoint: false }),
    ],
    shapes: [
      ...COMMERCE_IR.shapes,
      // Names the file binds itself, or another module's shape already took.
      shape("ActionPipeline", "orders", "action-pipeline"),
      shape("Summary", "orders", "summary"),
      shape("Summary", "billing", "summary"),
    ],
  };
  const built = buildManifest(ir).manifest;
  const entries = built.actions ?? [];
  type Entry = (typeof entries)[number];
  // Both are in `ir`, so the lookups always find them; the casts keep the spreads below complete.
  const cancel = entries.find((entry) => entry.key === "orders.order.cancel@1") as Entry;
  const list = entries.find((entry) => entry.key === "orders.order.list@1") as Entry;
  const manifest: StackraManifest = {
    ...built,
    actions: [
      ...entries,
      // A hosted package's entry: its schemas' files are not known, so it gets no adapter yet.
      { ...cancel, key: "kit.order.cancel@1", from: "@acme/kit" },
      // A schema the member does not declare, as input and as output.
      { ...cancel, key: "orders.order.void@1", input: { $ref: "#/schemas/orders.VoidOrderInput" } },
      {
        ...cancel,
        key: "orders.order.refund@1",
        output: { $ref: "#/schemas/orders.RefundOrderOutput" },
      },
      // Shapes whose names clash with a bound name and with each other.
      {
        ...list,
        key: "orders.order.pipeline@1",
        output: { $ref: "#/schemas/orders.ActionPipeline" },
      },
      {
        ...list,
        key: "orders.order.summary@1",
        input: { $ref: "#/schemas/orders.Summary" },
        output: { $ref: "#/schemas/billing.Summary" },
      },
    ] as NonNullable<StackraManifest["actions"]>,
  };
  const content = emitEncoreApi(ir, manifest)?.content ?? "";
  const endpoint = (
    entry: (typeof entries)[number] | undefined,
  ): { method: string; path: string } => entry?.["endpoint"] as { method: string; path: string };

  it("writes the endpoints file of a service, importing the pipeline, Encore, the helper and the server app", () => {
    expect(emitEncoreApi(ir, manifest)?.path).toBe("stackra-encore/commerce/api.ts");
    for (const line of [
      'import { ActionPipeline, requestCallOptions } from "@stackra/actions";',
      'import { api } from "encore.dev/api";',
      'import { CancelOrderAction } from "#modules/orders/actions/cancel-order.action";',
      'import { CancelOrderInput } from "#modules/orders/schemas/cancel-order-input.schema";',
      'import { answerCall } from "./http";',
      `import { app } from "${GENERATED_ENTRY}";`,
    ])
      expect(content).toContain(line);
    expect(content).not.toContain("~encore/auth");
    expect(content).not.toContain("getAuthData");
  });

  it("writes one raw adapter per action with the derived endpoint, answered by the one helper", () => {
    const { method, path } = endpoint(cancel);
    expect(content).toContain(
      [
        `/** ${method} ${path}: orders.order.cancel@1 through the action pipeline. */`,
        "export const ordersOrderCancelV1 = api.raw(",
        `  { method: "${method}", path: "${path}", expose: true, auth: false },`,
        "  (req, resp) =>",
        "    answerCall(req, resp, {",
        `      path: "${path}",`,
        "      anonymous: false,",
        "      action: CancelOrderAction,",
        "      input: CancelOrderInput,",
        "      execute: (container, input, actor, request, call) =>",
        "        new ActionPipeline(container).execute(CancelOrderAction, input as never, { actor, ...requestCallOptions(request), ...call }),",
        "    }),",
        ");",
      ].join("\n"),
    );
  });

  it("writes a query's adapter like an action's", () => {
    const { method, path } = endpoint(list);
    expect(method).toBe("GET");
    expect(content).toContain("export const ordersOrderListV1 = api.raw(");
    expect(content).toContain(`  { method: "GET", path: "${path}", expose: true, auth: false },`);
    expect(content).toContain(
      "        new ActionPipeline(container).execute(ListOrdersQuery, input as never, { actor, ...requestCallOptions(request), ...call }),",
    );
  });

  it("lets only an anonymous entry run without a credential; Encore auth is off for all", () => {
    expect(content).toContain("export const ordersHealthCheckV1 = api.raw(");
    expect(content.match(/anonymous: true/g)).toHaveLength(1);
    expect(content.match(/expose: true, auth: false/g)).toHaveLength(
      content.match(/= api\.raw\(/g)?.length ?? -1,
    );
    expect(content).not.toContain("auth: true");
  });

  it("writes no adapter for an entry without an endpoint or a hosted entry", () => {
    expect(content).not.toContain("CountOrdersQuery");
    expect(content).not.toContain("kitOrderCancelV1");
  });

  it("writes a hosted package's actions and controllers when the host imports its root module", () => {
    const kit = {
      member: "kit",
      package: "@acme/kit",
      modules: [{ key: "kit", class: "KitModule", file: "src/node/kit.module.ts", exports: [] }],
      services: [
        { class: "CancelOrderAction", from: "@acme/kit/node" },
        { class: "RoomController", from: "@acme/kit/node", path: "/realtime/room" },
      ],
    } as unknown as StackraManifest;
    const hosting: MemberIR = { ...ir, dependencies: [{ package: "@acme/kit", manifest: kit }] };
    const text = emitEncoreApi(hosting, manifest)?.content ?? "";
    for (const line of [
      'import { CancelOrderAction as CancelOrderAction2, RoomController } from "@acme/kit/node";',
      "export const kitOrderCancelV1 = api.raw(",
      "        new ActionPipeline(container).execute(CancelOrderAction2, input as never, { actor, ...requestCallOptions(request), ...call }),",
      "export const roomController = api.raw(",
      '  { method: "*", path: "/realtime/room", expose: true, auth: false },',
      "      execute: (container, _input, actor, request, call) => runController(container, RoomController, actor, request, call),",
    ])
      expect(text).toContain(line);
    // A hosted input class is not known, so its query string is not coerced.
    const hostedCancel = text.slice(text.indexOf("export const kitOrderCancelV1"));
    expect(hostedCancel.slice(0, hostedCancel.indexOf(");"))).not.toContain("input: ");
    const noRoot = { ...kit, modules: [{ key: "kit", class: "KitModule", exports: [] }] };
    const unhosted: MemberIR = {
      ...ir,
      dependencies: [{ package: "@acme/kit", manifest: noRoot as unknown as StackraManifest }],
    };
    expect(emitEncoreApi(unhosted, manifest)?.content).not.toContain("roomController");
  });

  it("writes a raw controller as a wildcard-method endpoint through the same helper", () => {
    const withController: MemberIR = {
      ...ir,
      classes: [
        ...ir.classes,
        {
          ...query("AuthCallbackController", "auth-callback", { path: "/api/auth/*" }),
          kind: "controller",
          file: "src/modules/orders/raw/auth-callback.controller.ts",
          importPath: "#modules/orders/raw/auth-callback.controller",
        },
      ],
    };
    const text = emitEncoreApi(withController, manifest)?.content ?? "";
    for (const line of [
      "export const authCallbackController = api.raw(",
      '  { method: "*", path: "/api/auth/*rest", expose: true, auth: false },',
      "      raw: true,",
      "      execute: (container, _input, actor, request, call) => runController(container, AuthCallbackController, actor, request, call),",
    ])
      expect(text).toContain(line);
    // The controller's declared guard is enforced at run time by runController, imported from the server entry.
    expect(text).toContain('import { runController } from "@stackra/app/server";');
    // A controller names no action, so serveGuardedCall never lets a forwarded token through it (ADR 0209).
    const controller = text.slice(text.indexOf("export const authCallbackController"));
    expect(controller).not.toContain("action:");
  });

  it("names each action's class to the helper, so a second hop is read from it", () => {
    expect(content.match(/^ {6}action: \w+,$/gm)).toHaveLength(
      content.match(/new ActionPipeline\(/g)?.length ?? -1,
    );
  });

  describe("the inbound webhook route (STA-1955)", () => {
    // BILLING_IR's StripeIntegration declares `webhooks`; a hosted package adds Resend's.
    const hosting: MemberIR = {
      ...BILLING_IR,
      dependencies: [
        ...BILLING_IR.dependencies,
        {
          package: "@stackra/messages",
          manifest: {
            member: "messages",
            package: "@stackra/messages",
            version: "0.1.0",
            integrations: [
              {
                key: "messages.resend",
                class: "ResendIntegration",
                file: "src/node/integrations/resend.integration.ts",
                webhookPath: "/webhooks/messages/resend/:connectionId",
              },
            ],
          },
        },
      ],
    };
    // No action, query or controller of its own: the webhook route alone writes the file.
    const text =
      emitEncoreApi(hosting, { ...buildManifest(hosting).manifest, actions: [] })?.content ?? "";

    it("writes two raw adapters per webhook Integration, own and hosted, around the generated controller", () => {
      expect(text).toContain('import { InboundWebhooksController } from "#stackra/webhooks";');
      expect(text).toContain('import { answerCall } from "./http";');
      for (const [name, path, integration, who] of [
        [
          "webhooksBillingStripe",
          "/webhooks/billing/stripe",
          "StripeIntegration",
          "the platform account's",
        ],
        [
          "webhooksBillingStripeByConnection",
          "/webhooks/billing/stripe/:connectionId",
          "StripeIntegration",
          "a connection's",
        ],
        [
          "webhooksMessagesResend",
          "/webhooks/messages/resend",
          "ResendIntegration",
          "the platform account's",
        ],
        [
          "webhooksMessagesResendByConnection",
          "/webhooks/messages/resend/:connectionId",
          "ResendIntegration",
          "a connection's",
        ],
      ] as const)
        expect(text).toContain(webhookAdapter(name, path, integration, who));
      expect(text.match(/= api\.raw\(/g)).toHaveLength(4);
    });

    it("never writes one wildcard route per service, which a second service would clash with", () => {
      expect(text).not.toContain("/webhooks/*");
      expect(text).not.toContain("*rest");
    });

    it("writes nothing for a service that receives no webhook", () => {
      const quiet: MemberIR = {
        ...hosting,
        classes: hosting.classes.filter((declared) => declared.kind !== "integration"),
        dependencies: BILLING_IR.dependencies,
      };
      expect(
        emitEncoreApi(quiet, { ...buildManifest(quiet).manifest, actions: [] }),
      ).toBeUndefined();
      expect(content).not.toContain("InboundWebhooksController");
    });
  });

  it("writes none for a package, an app or a service with no endpoint", () => {
    expect(emitEncoreApi({ ...ir, layout: "package" }, manifest)).toBeUndefined();
    expect(emitEncoreApi({ ...ir, layout: "app" }, manifest)).toBeUndefined();
    expect(emitEncoreApi(ir, { ...manifest, actions: [] })).toBeUndefined();
  });
});

/** The raw endpoint gen writes for one probe path, answered by the server app's own probe (STA-3274). */
function probeEndpoint(name: string, path: string): string {
  return [
    `/** GET ${path}: the app's health probe, answered by the server app (\`app.probe\`); this service owns the app's probe routes. */`,
    `export const ${name} = api.raw(`,
    `  { method: "GET", path: "${path}", expose: true, auth: false },`,
    `  (_req, resp) => answerProbe(resp, "${path}"),`,
    ");",
  ].join("\n");
}

describe("emitEncoreApi for the service that owns the app's probe routes (STA-3274)", () => {
  const built = buildManifest(COMMERCE_IR).manifest;
  const owner: MemberIR = { ...COMMERCE_IR, probes: true };
  const content = emitEncoreApi(owner, built)?.content ?? "";

  it("writes one raw public GET endpoint per probe path, /healthz then /readyz", () => {
    expect(content).toContain(probeEndpoint("probeHealthz", "/healthz"));
    expect(content).toContain(probeEndpoint("probeReadyz", "/readyz"));
    expect(content.indexOf("export const probeHealthz")).toBeLessThan(
      content.indexOf("export const probeReadyz"),
    );
    // Beside the service's own endpoints, which keep their adapters.
    expect(content).toContain("export const ordersOrderCancelV1 = api.raw(");
  });

  it("answers a probe with app.probe's status and JSON body, never cached, outside the request guards", () => {
    expect(content).toContain('import type { ServerResponse } from "node:http";');
    expect(content).toContain(
      [
        "/** Writes the server app's answer to a probe route: its status and its JSON body, never cached. */",
        "async function answerProbe(resp: ServerResponse, path: string): Promise<void> {",
        '  const answer = await app.probe("GET", path);',
        "  // `probe` answers both probe paths; undefined would mean a route it does not know.",
        "  if (answer === undefined) throw new Error(`no probe answers GET ${path}`);",
        '  resp.writeHead(answer.status, { "content-type": "application/json", "cache-control": "no-store" });',
        "  resp.end(JSON.stringify(answer.body));",
        "}",
      ].join("\n"),
    );
    // A probe never runs inside the call pipeline: a drain must still answer /healthz with 503.
    const probes = content.slice(content.indexOf("async function answerProbe"));
    expect(probes.slice(0, probes.indexOf("\n}\n"))).not.toContain("handlers.run");
  });

  it("writes no probe endpoint for a service that does not own them", () => {
    const other = emitEncoreApi(COMMERCE_IR, built)?.content ?? "";
    expect(other).not.toContain("/healthz");
    expect(other).not.toContain("/readyz");
    expect(other).not.toContain("answerProbe");
    expect(other).not.toContain("node:http");
  });

  it("writes the endpoints file for an owner with no endpoint of its own, importing no helper of ./http", () => {
    const bare = emitEncoreApi(owner, { ...built, actions: [] });
    expect(bare?.path).toBe("stackra-encore/commerce/api.ts");
    expect(bare?.content).toContain(probeEndpoint("probeReadyz", "/readyz"));
    expect(bare?.content).not.toContain('from "./http"');
    expect(bare?.content).not.toContain("@stackra/actions");
    expect(bare?.content).toContain(`import { app } from "${GENERATED_ENTRY}";`);
  });

  it("keeps the probe endpoints raw in typed mode", () => {
    const typed = emitEncoreApi({ ...owner, encoreEndpoints: { mode: "typed" } }, built)?.content;
    expect(typed).toContain(probeEndpoint("probeHealthz", "/healthz"));
    expect(typed).toContain("api<CancelOrderInput, CancelOrderOutputAnswer>(");
  });
});

describe("emitEncoreApi in typed mode (STA-2934)", () => {
  const typedIr: MemberIR = {
    ...COMMERCE_IR,
    encoreEndpoints: { mode: "typed" },
    classes: [
      ...COMMERCE_IR.classes,
      query("CheckHealthQuery", "check-health", {
        key: "health.check",
        actors: ["anonymous", "user"],
      }),
    ],
  };
  const built = buildManifest(typedIr).manifest;
  const entries = built.actions ?? [];
  const cancel = entries.find((entry) => entry.key === "orders.order.cancel@1");
  const { method, path } = (cancel?.["endpoint"] ?? {}) as { method: string; path: string };
  const content = emitEncoreApi(typedIr, built)?.content ?? "";

  it("writes each action as api<Input, Output>() behind the app's auth handler, through answerTyped", () => {
    expect(content).toContain(
      [
        "export const ordersOrderCancelV1 = api<CancelOrderInput, CancelOrderOutputAnswer>(",
        `  { method: "${method}", path: "${path}", expose: true, auth: true },`,
        `  // ${method} ${path}: orders.order.cancel@1 through the action pipeline, as the auth handler's actor.`,
        "  (input) =>",
        "    answerTyped<CancelOrderOutputAnswer>({",
        "      anonymous: false,",
        "      action: CancelOrderAction,",
        "      input,",
        "      execute: (container, input, actor, request, call) =>",
        "        new ActionPipeline(container).execute(CancelOrderAction, input as never, { actor, ...requestCallOptions(request), ...call }),",
        "    }),",
        ");",
      ].join("\n"),
    );
    expect(content).not.toContain("= api.raw(");
    expect(content).toContain('import { answerTyped } from "./http";');
  });

  it("types each endpoint by wire types written into the file, never by importing the schema classes", () => {
    expect(content).toContain("export interface CancelOrderInput {");
    expect(content).toContain("export interface CancelOrderOutput {");
    expect(content).toContain("export interface ListOrdersOutput {");
    expect(content).toContain("export interface OrderView {");
    expect(content).not.toContain('from "#modules/orders/schemas/');
    // Encore reads a comment before a declaration or an endpoint as API documentation.
    expect(content).not.toMatch(/\*\/\n(export (interface|type|const))/);
    expect(content).not.toMatch(/\/\/[^\n]*\nexport /);
  });

  it("opens only an anonymous entry to a call without auth data: auth: false to Encore", () => {
    expect(content).toContain("export const ordersHealthCheckV1 = api(");
    expect(content).toMatch(/\{ method: "GET", path: "[^"]+", expose: true, auth: false \},/);
    expect(content).toContain("  (): Promise<NoContentAnswer> =>");
    expect(content).toContain("      input: {},");
    expect(content.match(/anonymous: true/g)).toHaveLength(1);
    expect(content.match(/auth: false/g)).toHaveLength(1);
  });

  it("keeps controllers raw beside the typed endpoints, through answerCall", () => {
    const withController: MemberIR = {
      ...typedIr,
      classes: [
        ...typedIr.classes,
        {
          ...query("AuthCallbackController", "auth-callback", { path: "/api/auth/*" }),
          kind: "controller",
          file: "src/modules/orders/raw/auth-callback.controller.ts",
          importPath: "#modules/orders/raw/auth-callback.controller",
        },
      ],
    };
    const text = emitEncoreApi(withController, built)?.content ?? "";
    expect(text).toContain('import { answerCall, answerTyped } from "./http";');
    expect(text).toContain("export const authCallbackController = api.raw(");
    expect(text).toContain(
      "export const ordersOrderCancelV1 = api<CancelOrderInput, CancelOrderOutputAnswer>(",
    );
  });

  it("gives a class whose name a wire type took an alias", () => {
    const clashing: StackraManifest = {
      ...built,
      schemas: {
        ...(built.schemas as Record<string, unknown>),
        "orders.CancelOrderAction": { type: "object", properties: { id: { type: "string" } } },
      },
      actions: entries.map((entry) =>
        entry.key === "orders.order.cancel@1"
          ? { ...entry, output: { $ref: "#/schemas/orders.CancelOrderAction" } }
          : entry,
      ) as NonNullable<StackraManifest["actions"]>,
    };
    const text = emitEncoreApi(typedIr, clashing)?.content ?? "";
    expect(text).toContain("export interface CancelOrderAction {");
    expect(text).toContain(
      'import { CancelOrderAction as CancelOrderAction2 } from "#modules/orders/actions/cancel-order.action";',
    );
    expect(text).toContain("api<CancelOrderInput, CancelOrderActionAnswer>(");
    expect(text).toContain("      action: CancelOrderAction2,");
  });

  it("answers every typed endpoint, authenticated ones included, with a Cache-Control header field (ADR 0325 r22)", () => {
    const endpoints = [
      ...content.matchAll(
        /^export const (\w+) = api(?:<\w+, (\w+)>)?\(\n {2}\{ [^\n]*auth: (true|false) \},\n[^\n]*\n {2}\((?:input)?\)(?:: Promise<(\w+)>)? =>\n {4}answerTyped<(\w+)>\(/gm,
      ),
    ];
    expect(endpoints.map(([, name]) => name)).toEqual(
      [...content.matchAll(/^export const (\w+) = api[<(]/gm)].map(([, name]) => name),
    );
    expect(endpoints.filter(([, , , auth]) => auth === "true").length).toBeGreaterThan(0);
    for (const [, name, typed, , promised, answered] of endpoints) {
      const answer = typed ?? promised;
      expect({ name, answered }).toEqual({ name, answered: answer });
      expect(content).toMatch(
        new RegExp(
          `^export interface ${answer}(?: extends \\w+)? \\{\\n  cacheControl: Header<"Cache-Control">;\\n\\}$`,
          "m",
        ),
      );
    }
    expect(content).toContain(
      "export interface CancelOrderOutputAnswer extends CancelOrderOutput {",
    );
    expect(content).toContain("export interface NoContentAnswer {");
    expect(content).toContain('import { api, type Header } from "encore.dev/api";');
  });

  it("writes raw adapters, byte for byte as before, when the mode is raw or the section is absent", () => {
    const raw = emitEncoreApi({ ...typedIr, encoreEndpoints: { mode: "raw" } }, built)?.content;
    const absent = emitEncoreApi({ ...COMMERCE_IR, classes: typedIr.classes }, built)?.content;
    expect(raw).toBe(absent);
    expect(raw).toContain("export const ordersOrderCancelV1 = api.raw(");
    expect(raw).not.toContain("answerTyped");
    expect(raw).not.toContain("export interface");
    expect(raw).not.toContain("Cache-Control");
  });
});
