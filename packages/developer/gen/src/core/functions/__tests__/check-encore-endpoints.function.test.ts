/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEncoreEndpoints` (STA-2934): no section and a valid typed section pass; the section on a
 *          package, an unknown mode, an actor in raw mode and a malformed actor are `service_endpoints_invalid`; an
 *          actor naming a member file that does not export it is `endpoint_actor_unresolved` (a package specifier is
 *          not checked); in typed mode a stream call is `typed_endpoint_stream`, a schema no manifest holds or a
 *          non-object input or output is `typed_endpoint_shape`, and a nested GET field is `typed_endpoint_query_shape`;
 *          raw mode checks none of them.
 * Boundary: test only; runs on the commerce IR fixture and the manifest `buildManifest` derives from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2934 note); ADR 0294 (decision 22).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { checkEncoreEndpoints } from "#core/functions/check-encore-endpoints.function";
import type { MemberIR } from "#core/types/member-ir.type";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";

const ACTOR = {
  from: "#modules/orders/functions/actor-of-auth-data.function",
  name: "actorOfAuthData",
};

/** The commerce fixture with a file exporting the actor function. */
const IR: MemberIR = {
  ...COMMERCE_IR,
  files: [
    ...COMMERCE_IR.files,
    {
      file: "src/modules/orders/functions/actor-of-auth-data.function.ts",
      importPath: ACTOR.from,
      folder: "modules",
      names: [{ name: ACTOR.name, typeOnly: false }],
    },
  ],
};
const BUILT = buildManifest(IR).manifest;

/** The codes `checkEncoreEndpoints` answers for `section` over `manifest`. */
function codes(
  section: NonNullable<MemberIR["encoreEndpoints"]>,
  manifest: StackraManifest = BUILT,
  ir = IR,
): string[] {
  return checkEncoreEndpoints({ ...ir, encoreEndpoints: section }, manifest).map(
    (error) => error.code,
  );
}

/** `BUILT` with the cancel entry changed by `change`. */
function withCancel(
  change: Record<string, unknown>,
  schemas: Record<string, unknown> = {},
): StackraManifest {
  return {
    ...BUILT,
    schemas: {
      ...(BUILT.schemas as Record<string, unknown>),
      ...schemas,
    } as NonNullable<StackraManifest["schemas"]>,
    actions: (BUILT.actions ?? []).map((entry) =>
      entry.key === "orders.order.cancel@1" ? { ...entry, ...change } : entry,
    ) as NonNullable<StackraManifest["actions"]>,
  };
}

describe(checkEncoreEndpoints, () => {
  it("passes a member with no section and a valid typed section", () => {
    expect(checkEncoreEndpoints(IR, BUILT)).toEqual([]);
    expect(codes({ mode: "typed", actor: ACTOR, encorePath: true })).toEqual([]);
    expect(codes({ mode: "typed", encorePath: true })).toEqual([]);
    expect(codes({ mode: "raw" })).toEqual([]);
  });

  it("refuses the section outside a service, an unknown mode, and an actor raw mode never reads", () => {
    expect(codes({ mode: "typed", encorePath: true }, BUILT, { ...IR, layout: "package" })).toEqual(
      ["service_endpoints_invalid"],
    );
    expect(codes({ mode: "Fancy" })).toEqual(["service_endpoints_invalid"]);
    expect(codes({ mode: "raw", actor: ACTOR })).toEqual(["service_endpoints_invalid"]);
  });

  it("refuses an actor that is not { from, name } with an identifier name", () => {
    for (const actor of [
      null,
      "actorOfAuthData",
      { from: ACTOR.from },
      { from: "", name: "x" },
      { from: ACTOR.from, name: "not-a-name" },
      { ...ACTOR, keyFields: "apiKeyId" },
      { ...ACTOR, keyFields: ["api-key"] },
      { ...ACTOR, keyFields: [42] },
    ])
      expect(codes({ mode: "typed", actor, encorePath: true })).toEqual([
        "service_endpoints_invalid",
      ]);
  });

  it("accepts keyFields that list identifiers", () => {
    expect(
      codes({ mode: "typed", actor: { ...ACTOR, keyFields: ["apiKeyId"] }, encorePath: true }),
    ).toEqual([]);
  });

  it("refuses an own specifier whose file does not export the actor function; a package specifier is not checked", () => {
    expect(
      codes({ mode: "typed", actor: { ...ACTOR, name: "otherName" }, encorePath: true }),
    ).toEqual(["endpoint_actor_unresolved"]);
    expect(
      codes({
        mode: "typed",
        actor: { from: "#modules/orders/missing", name: "actorOfAuthData" },
        encorePath: true,
      }),
    ).toEqual(["endpoint_actor_unresolved"]);
    expect(
      codes({
        mode: "typed",
        actor: { from: "@acme/auth", name: "actorOfAuthData" },
        encorePath: true,
      }),
    ).toEqual([]);
  });

  it("refuses a typed service whose tsconfig does not map ~encore/*, which Encore's bundler needs", () => {
    const errors = checkEncoreEndpoints({ ...IR, encoreEndpoints: { mode: "typed" } }, BUILT);
    expect(errors.map((error) => [error.code, error.file])).toEqual([
      ["typed_endpoint_tsconfig_path", "tsconfig.json"],
    ]);
    expect(errors[0]?.fix).toContain('"~encore/*": ["./encore.gen/*"]');
    expect(codes({ mode: "raw" })).toEqual([]);
  });

  it("refuses a stream call, which a typed endpoint cannot answer", () => {
    const errors = checkEncoreEndpoints(
      { ...IR, encoreEndpoints: { mode: "typed", encorePath: true } },
      withCancel({ stream: true }),
    );
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["typed_endpoint_stream", "orders.order.cancel@1"],
    ]);
    expect(errors[0]?.file).toBe("src/modules/orders/actions/cancel-order.action.ts");
  });

  it("refuses a schema no manifest holds, and a non-object input or output", () => {
    expect(
      codes(
        { mode: "typed", encorePath: true },
        withCancel({ input: { $ref: "#/schemas/orders.Gone" } }),
      ),
    ).toEqual(["typed_endpoint_shape"]);
    expect(
      codes({ mode: "typed", encorePath: true }, withCancel({ output: { type: "string" } })),
    ).toEqual(["typed_endpoint_shape"]);
    expect(
      codes(
        { mode: "typed", encorePath: true },
        withCancel(
          { output: { $ref: "#/schemas/orders.Ids" } },
          { "orders.Ids": { type: "array", items: { type: "string" } } },
        ),
      ),
    ).toEqual(["typed_endpoint_shape"]);
  });

  it("refuses an output field named cacheControl, which a typed answer sends as its Cache-Control header", () => {
    const errors = checkEncoreEndpoints(
      { ...IR, encoreEndpoints: { mode: "typed", encorePath: true } },
      withCancel(
        { output: { $ref: "#/schemas/orders.Cached" } },
        { "orders.Cached": { type: "object", properties: { cacheControl: { type: "string" } } } },
      ),
    );
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["typed_endpoint_reserved_field", "orders.order.cancel@1.cacheControl"],
    ]);
    // an input field of that name is the caller's own data, never a header
    expect(
      codes(
        { mode: "typed", encorePath: true },
        withCancel(
          { input: { $ref: "#/schemas/orders.Cached" } },
          { "orders.Cached": { type: "object", properties: { cacheControl: { type: "string" } } } },
        ),
      ),
    ).toEqual([]);
  });

  it("reads a hosted entry's schema from its package's manifest", () => {
    const kitSchemas = {
      "kit.KitInput": { type: "object", properties: { id: { type: "string" } } },
    };
    const hosting: MemberIR = {
      ...IR,
      dependencies: [
        {
          package: "@acme/kit",
          manifest: {
            member: "kit",
            package: "@acme/kit",
            modules: [
              { key: "kit", class: "KitModule", file: "src/node/kit.module.ts", exports: [] },
            ],
            services: [{ class: "KitAction", from: "@acme/kit/node" }],
            schemas: kitSchemas,
          } as unknown as StackraManifest,
        },
      ],
    };
    const cancel = (BUILT.actions ?? []).find((entry) => entry.key === "orders.order.cancel@1");
    const manifest: StackraManifest = {
      ...BUILT,
      actions: [
        ...(BUILT.actions ?? []),
        {
          ...cancel,
          key: "kit.kit.do@1",
          class: "KitAction",
          from: "@acme/kit",
          input: { $ref: "#/schemas/kit.KitInput" },
          output: undefined,
        },
      ] as NonNullable<StackraManifest["actions"]>,
    };
    expect(codes({ mode: "typed", encorePath: true }, manifest, hosting)).toEqual([]);
    const noSchemas: MemberIR = {
      ...hosting,
      dependencies: hosting.dependencies.map((dependency) => ({
        ...dependency,
        manifest: { ...dependency.manifest, schemas: {} },
      })),
    };
    expect(codes({ mode: "typed", encorePath: true }, manifest, noSchemas)).toEqual([
      "typed_endpoint_shape",
    ]);
  });

  it("refuses a GET input field Encore cannot read from a query string", () => {
    const list = (BUILT.actions ?? []).find((entry) => entry.key === "orders.order.list@1");
    const inputKey = String((list?.["input"] as { $ref?: string } | undefined)?.$ref).slice(
      "#/schemas/".length,
    );
    const input = (BUILT.schemas as Record<string, { properties: Record<string, unknown> }>)[
      inputKey
    ];
    const nested: StackraManifest = {
      ...BUILT,
      schemas: {
        ...(BUILT.schemas as Record<string, unknown>),
        [inputKey]: {
          ...input,
          properties: {
            ...input?.properties,
            filter: { type: "object", properties: { status: { type: "string" } } },
            views: { type: "array", items: { $ref: "#/schemas/orders.OrderView" } },
            tags: { type: "array", items: { type: "string" } },
          },
        },
      } as NonNullable<StackraManifest["schemas"]>,
    };
    const errors = checkEncoreEndpoints(
      { ...IR, encoreEndpoints: { mode: "typed", encorePath: true } },
      nested,
    );
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["typed_endpoint_query_shape", "orders.order.list@1.filter"],
      ["typed_endpoint_query_shape", "orders.order.list@1.views"],
    ]);
  });

  it("checks none of the typed rules in raw mode", () => {
    expect(
      codes(
        { mode: "raw" },
        withCancel({ stream: true, input: { $ref: "#/schemas/orders.Gone" } }),
      ),
    ).toEqual([]);
  });
});
