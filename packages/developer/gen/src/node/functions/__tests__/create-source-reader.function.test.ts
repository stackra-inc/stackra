/**
 * Stackra file contract:
 * Purpose: unit tests of `createSourceReader`'s refusals on a fixture of banned forms: `shape_number_kind`,
 *          `shape_unknown_type` (a literal union, an interface, an inferred enum literal with the annotation fix),
 *          `shape_default_not_constant`, `shape_rule_not_constant`, `shape_hatch_reason_missing`, `shape_hatch_local_binding`,
 *          `shape_decorator_type_mismatch`, `action_handle_signature`, `two_declarations_in_file`,
 *          `partner_mismatch`, `event_base_abstract` and `token_not_a_class` (never for a `#stackra/clients/*`
 *          client, which is a class token before its file exists), each with a position and a fix; a
 *          derived shape (`PickType`) and a discriminated union read correctly; and each model's entity facts
 *          (a trait's public id fields stay public ids, STA-1720; its list, prefix-less id, Translated and enum fields keep
 *          their types, STA-2215; `[OptionalProps]` keys, a one-to-many with its inverse, a `Ref` many-to-one, a `Link` across models,
 *          getters, a trait object argument keeping its constant properties, STA-1408) with `relation_decorator_missing` for a relation gen cannot read; `Translated`,
 *          `TranslatedStrings` and `Upload<Bucket>` fields read as the `translated` and `upload` kinds (STA-1218);
 *          a replica query's `Promise<ReplicaPage>` or `Promise<ReplicaPage<T>>` reads as `replica` (ADR 0338), and a
 *          stream action's `Promise<ReadableStream<T>>` as `stream` (G1b); a
 *          listener's `handle` parameter reads as its event class (its own, or a `#stackra/clients/*` one by its import),
 *          `EventEnvelope` as a relay, and anything else as `listener_handle_signature` (ADR 0260 decision 4); a
 *          trailing `tool: false, // reason:` comment; and the OS gen pass forms (STA-1283): a bare or prefix-union
 *          `PublicId`, `Readonly<Record>`, an imported regular expression constant and `this.<field>` spreads; and a
 *          field typed with another package's interface, alias or union that ships `X$` read as `shipped` (STA-1290).
 *          A `@Field(zod)` hatch carries the named imports its source uses, and `clientImports` lists the services any own
 *          file (tests included) imports a client from (STA-1293). A package config override takes its fields from the base's
 *          `Config({ schema })` options class, reading `this.<field>` spreads, `Object.freeze` constants and `I18n` keys
 *          as constants, and a shipped `X$` of a declared package the program never loaded is still found (STA-1296).
 *          `kind_base_name_reserved`, `partner_mismatch` for a same-stem kind (a Resource), `secret_name_missing` and
 *          each file's exported class names (STA-1306), the workflows a class body starts (`workflows`, ADR 0101), `port_key_mismatch` for a port whose `~key` brand is not `<member>.<Port>` (STA-1810). A `@Classify(Class)` facet carries its data class's constant
 *          effects as `options.dataClass` (STA-1251), and an action's `dataClass` reads as its key (STA-2594). Each exported `defineSlot<P>` and `fillSlot` of `@stackra/panel`
 *          reads with its options, import and props record, and a non-constant fill is `slot_options_not_constant`
 *          (ADR 0438). A `PickType` of, or a form extending, a `remoteShape` of `#stackra/clients/<service>` reads as a
 *          `remote` base; `Settings.pick` of `#stackra/settings` is a schema kind; a renamed enum case in a default is
 *          `shape_default_member_unresolved` (STA-1363). A `Settings.pick([...])` class compiles over the picked keys of
 *          the member's own settings classes, a section's key included, and an unknown key is `settings_key_unresolved`
 *          (stackra-209). The forms the `base-matches-suffix` lint accepts (STA-1365): `extends Error` in an `.error.ts`
 *          file, a `src/testing/` harness and a class under the lint's disable line with a reason are not listed for
 *          `kind_unregistered_base` (other bases and a reasonless disable are); an abstract `Event` base is no
 *          `event_base_abstract`; an abstract base's protected constructor is not read, a subclass takes the nearest
 *          one; a driver extending its port has no tokens only in `@stackra/contracts`; `I18nKey` is the `i18n_key` brand.
 *          A driver over another package's base takes its port from that package's entry, never the base's `#` path.
 *          A typed defaulted constructor parameter is a token (the default serves hand construction only), and an
 *          inferred one is `token_not_a_class` (STA-1536). A `.d.mts` base typed `import("@stackra/config").ConfigClass`
 *          keeps its kind (STA-1738). `@Deprecated` on a class and a field and a trait's `deprecated` option read as
 *          their terms (never a facet), and a sunset inside the window, a malformed one and a non-constant one are
 *          `deprecation_window_short`, `deprecation_invalid` and `deprecation_not_constant` (STA-2836). A config override
 *          of a built package (its options class named by `ConfigClass<X, …>`) written as a literal union reads as an
 *          enum or a literal union, `narrowed` when it admits fewer values; a widening one is `shape_override_widens`
 *          and a union with a non-literal member stays `shape_unknown_type` (STA-3603). A notification's
 *          trigger is the event class its `recipients` parameter takes (own, or a consumed service's by its import),
 *          none for any other parameter, and its sibling `.mail.tsx` export is its mail body (STA-3602). An imported
 *          class keeps the name its import gives it, and `driverRegistryKeys` lists an authored `DriverRegistry`
 *          augmentation's keys (STA-1605).
 * Boundary: test only; writes the fixture under `.cache/` and opens TypeScript on it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 26, 2026-10-23 item 13, decision 28); ADR 0305
 *                     (rules 6, 13 and 19); ADR 0097 (decision 3); ADR 0162 (decision 2); ADR 0222 (decision 2);
 *                     ADR 0260 (decision 4).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { BUILT_IN_DATA_CLASSES } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { createSourceReader } from "#node/functions/create-source-reader.function";
import { openHost } from "#node/functions/open-host.function";
import { readMemberFacts } from "#node/functions/read-member-facts.function";
import { writeFixtureMember } from "#node/__tests__/fixtures/write-fixture-member";

/** The banned and edge forms, one per file. */
const SOURCES: Readonly<Record<string, string>> = {
  "src/core/schemas/banned.schema.ts": [
    'import { Field, Int, Str, Schema } from "@stackra/validation";',
    'import { OrderStatus } from "#contracts/enums/order-status.enum";',
    "",
    "interface Loose { a: string }",
    // A const with a constant initializer is a constant (gen AGENTS.md), so the rule reads one computed at run time.
    'const LIMIT: number = Number("5");',
    "const LOCAL_HATCH = OrderStatus;",
    "",
    "export class Banned extends Schema {",
    "  count!: number;",
    '  mode!: "a" | "b";',
    "  loose!: Loose;",
    "  status = OrderStatus.Paid;",
    "  createdAt: Date = new Date();",
    "  @Int({ max: LIMIT })",
    "  capped!: number;",
    "  @Field(OrderStatus)",
    "  hatched!: string;",
    "  // reason: a binding beside the class, which the generated schema cannot import",
    "  @Field(LOCAL_HATCH)",
    "  local!: string;",
    "  @Str({ max: 3 })",
    "  misplaced!: boolean;",
    "}",
    "",
  ].join("\n"),
  "src/contracts/enums/order-status.enum.ts": [
    'import { Enum } from "@stackra/contracts";',
    'export const OrderStatus = Enum.of({ Pending: "pending", Paid: "paid" });',
    "export type OrderStatus = Enum.Value<typeof OrderStatus>;",
    "",
  ].join("\n"),
  "src/core/schemas/two.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    "export class One extends Schema {}",
    "export class Two extends Schema {}",
    "",
  ].join("\n"),
  // A package's committed entity list is gen's own output (STA-1874): never read back, so never refused.
  "src/node/entities.gen.ts": [
    "export const OneSchema = {};",
    "export const TWO_ENTITIES = [OneSchema];",
    "",
  ].join("\n"),
  "src/node/actions/untyped.action.ts": [
    'import { Action } from "@stackra/actions";',
    'export class UntypedAction extends Action({ key: "order.untyped" }) {',
    "  async handle(input: string): Promise<number> {",
    "    return input.length;",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/node/queries/replica.query.ts": [
    'import { Query, type ReplicaPage } from "@stackra/actions";',
    'export class ReplicaQuery extends Query({ key: "order.replica" }) {',
    "  async handle(): Promise<ReplicaPage> {",
    '    return { rows: [], removed: [], cursor: "0", asOf: new Date(), full: true };',
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/node/queries/typed-replica.query.ts": [
    'import { Query, type ReplicaPage } from "@stackra/actions";',
    'export class TypedReplicaQuery extends Query({ key: "order.typed_replica" }) {',
    "  async handle(): Promise<ReplicaPage<string>> {",
    '    return { rows: [], removed: [], cursor: "0", asOf: new Date(), full: true };',
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/node/actions/stream-turn.action.ts": [
    'import { Action, Idempotency } from "@stackra/actions";',
    'import { ActorKind } from "@stackra/contracts";',
    "export class StreamTurnAction extends Action({",
    '  key: "turn.stream",',
    "  actors: [ActorKind.User],",
    "  stream: true,",
    "  tool: false,",
    "  idempotency: Idempotency.Never,",
    "}) {",
    "  async handle(): Promise<ReadableStream<{ readonly type: string }>> {",
    "    return new ReadableStream();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/node/events/raw.event.ts": [
    'import { Event } from "@stackra/events";',
    "export class RawEvent extends Event {}",
    "",
  ].join("\n"),
  "src/core/services/bad-token.service.ts": [
    'import { Service } from "@stackra/container";',
    "export class BadTokenService extends Service {",
    "  constructor(private readonly name: string) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/services/catalogue-reader.service.ts": [
    'import { Service } from "@stackra/container";',
    'import type { CatalogueClient } from "#stackra/clients/catalogue";',
    "export class CatalogueReaderService extends Service {",
    "  constructor(private readonly catalogue: CatalogueClient) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/events/order-placed.event.ts": [
    'import { IntegrationEvent } from "@stackra/events";',
    'export class OrderPlaced extends IntegrationEvent({ name: "order.placed" }) {}',
    "",
  ].join("\n"),
  "src/core/listeners/ship-on-order-placed.listener.ts": [
    'import { Listener } from "@stackra/events";',
    'import { OrderPlaced } from "#core/events/order-placed.event";',
    "export class ShipOnOrderPlacedListener extends Listener {",
    "  async handle(event: OrderPlaced): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/listeners/list-on-app-approved.listener.ts": [
    'import { Listener } from "@stackra/events";',
    'import type { AppApproved } from "#stackra/clients/developer";',
    "export class ListOnAppApprovedListener extends Listener {",
    "  async handle(event: AppApproved): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/listeners/webhooks-relay.listener.ts": [
    'import { Listener } from "@stackra/events";',
    'import type { EventEnvelope } from "@stackra/outbox/contracts";',
    "export class WebhooksRelayListener extends Listener {",
    "  async handle(envelope: EventEnvelope): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/listeners/by-name.listener.ts": [
    'import { Listener } from "@stackra/events";',
    "export class ByNameListener extends Listener {",
    "  async handle(event: string): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/order-view.schema.ts": [
    'import type { PublicId } from "@stackra/contracts";',
    'import { Schema } from "@stackra/validation";',
    "export class OrderView extends Schema {",
    '  id!: PublicId<"ord">;',
    "  note?: string;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/order-ref.schema.ts": [
    'import { PickType } from "@stackra/validation";',
    'import { OrderView } from "#core/schemas/order-view.schema";',
    'export class OrderRef extends PickType(OrderView, ["id"]) {}',
    "",
  ].join("\n"),
  "src/core/schemas/link-cta.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import { OrderStatus } from "#contracts/enums/order-status.enum";',
    "export class LinkCta extends Schema {",
    "  kind!: typeof OrderStatus.Pending;",
    "  href!: string;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/paid-cta.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import { OrderStatus } from "#contracts/enums/order-status.enum";',
    "export class PaidCta extends Schema {",
    "  kind!: typeof OrderStatus.Paid;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/banner.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import { LinkCta } from "#core/schemas/link-cta.schema";',
    'import { PaidCta } from "#core/schemas/paid-cta.schema";',
    "export class Banner extends Schema {",
    "  cta!: LinkCta | PaidCta;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader", async () => {
  const root = writeFixtureMember("banned", SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const declared: ReturnType<typeof reader.classes>[number][] = [];
  for (const file of reader.sources) {
    declared.push(...reader.classes(file));
    reader.exports(file);
  }
  host.close();
  const codes = reader.errors.map((error) => `${error.code} ${error.subject}`);

  it("refuses the banned shape forms with a fix", () => {
    expect(codes).toContain("shape_number_kind Banned.count");
    expect(codes).toContain("shape_unknown_type Banned.mode");
    expect(codes).toContain("shape_unknown_type Banned.loose");
    expect(codes).toContain("shape_unknown_type Banned.status");
    expect(codes).toContain("shape_default_not_constant Banned.createdAt");
    expect(codes).toContain("shape_rule_not_constant Banned.capped");
    expect(codes).toContain("shape_hatch_reason_missing Banned.hatched");
    expect(codes).toContain("shape_hatch_local_binding Banned.local");
    expect(codes).not.toContain("shape_hatch_local_binding Banned.hatched");
    expect(codes).toContain("shape_decorator_type_mismatch Banned.misplaced");
    const status = reader.errors.find((error) => error.subject === "Banned.status");
    expect(status?.fix).toBe("annotate the field: `status: OrderStatus = OrderStatus.Paid`");
    expect(status?.file).toBe("src/core/schemas/banned.schema.ts");
    expect(status?.line).toBeGreaterThan(0);
  });

  it("refuses the banned class and file forms", () => {
    expect(codes).toContain("two_declarations_in_file src/core/schemas/two.schema.ts");
    expect(codes).not.toContain("two_declarations_in_file src/node/entities.gen.ts");
    expect(codes).toContain("action_handle_signature UntypedAction");
    expect(codes).toContain("event_base_abstract RawEvent");
    expect(codes).toContain("token_not_a_class BadTokenService.constructor");
  });

  it("accepts ReplicaPage and ReplicaPage<T> as a replica query's output (ADR 0338)", () => {
    expect(codes).not.toContain("action_handle_signature ReplicaQuery");
    expect(codes).not.toContain("action_handle_signature TypedReplicaQuery");
    expect(declared.find((item) => item.name === "ReplicaQuery")?.handle).toEqual({
      replica: true,
    });
    expect(declared.find((item) => item.name === "TypedReplicaQuery")?.handle).toEqual({
      replica: true,
    });
  });

  it("reads a ReadableStream output as a stream action's (G1b)", () => {
    expect(codes).not.toContain("action_handle_signature StreamTurnAction");
    expect(declared.find((item) => item.name === "StreamTurnAction")?.handle).toEqual({
      stream: true,
    });
  });

  it("takes a generated client as its class token before its file exists", () => {
    expect(codes).not.toContain("token_not_a_class CatalogueReaderService.constructor");
    expect(declared.find((item) => item.name === "CatalogueReaderService")?.deps).toEqual([
      { class: { name: "CatalogueClient", from: "#stackra/clients/catalogue" } },
    ]);
  });

  it("reads a listener's event class: its own, or a generated client's by its import", () => {
    const own = declared.find((item) => item.name === "ShipOnOrderPlacedListener")?.handle;
    expect(own?.event?.name).toBe("OrderPlaced");
    expect(own?.event?.from).toContain("order-placed.event");
    expect(declared.find((item) => item.name === "ListOnAppApprovedListener")?.handle).toEqual({
      event: { name: "AppApproved", from: "#stackra/clients/developer" },
    });
    expect(codes).not.toContain("listener_handle_signature ListOnAppApprovedListener");
  });

  it("reads an EventEnvelope parameter as a relay and refuses a parameter that is no event class", () => {
    expect(declared.find((item) => item.name === "WebhooksRelayListener")?.handle).toEqual({
      relay: true,
    });
    expect(codes).toContain("listener_handle_signature ByNameListener");
    expect(codes).not.toContain("listener_handle_signature WebhooksRelayListener");
  });

  it("reads a derived shape and a discriminated union", () => {
    expect(
      shapes.find((shape) => shape.name === "OrderRef")?.fields.map((field) => field.name),
    ).toEqual(["id"]);
    expect(shapes.find((shape) => shape.name === "Banner")?.fields[0]?.type).toEqual({
      kind: "union",
      discriminator: "kind",
      members: [
        { name: "LinkCta", module: "banned" },
        { name: "PaidCta", module: "banned" },
      ],
    });
    expect(shapes.find((shape) => shape.name === "PaidCta")?.fields[0]?.type).toEqual({
      kind: "enum",
      name: "OrderStatus.Paid",
      values: ["paid"],
    });
  });
});

/** A stand-in `@stackra/model`: the kind base, two traits, the relation types and decorators. */
const MODEL_STAND_IN: Readonly<Record<string, string>> = {
  "node_modules/@stackra/model/package.json": JSON.stringify({
    name: "@stackra/model",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/model/index.d.ts": [
    'export declare abstract class ModelBase { protected readonly "~kind": "model"; }',
    'export interface Trait<F extends object> { readonly "~fields"?: F; }',
    "type Fields<T extends readonly unknown[]> = T extends readonly [infer Head, ...infer Rest]",
    "  ? (Head extends Trait<infer F> ? F : unknown) & Fields<Rest>",
    "  : unknown;",
    "export declare const Model: {",
    "  with<T extends readonly Trait<object>[]>(...traits: T): abstract new () => ModelBase & Fields<T>;",
    "};",
    "export declare function HasPublicId<P extends string>(prefix: P): Trait<{ id: string }>;",
    "// The real traits' public ids (STA-1720): read through `Fields<T>`, they must stay public ids, never unknown.",
    "export type PublicId<P extends string = string> = `${P}_${string}`;",
    "export declare function HasTypedId<const P extends string>(prefix: P): Trait<{ id: PublicId<P> }>;",
    'export declare const BelongsToTenant: Trait<{ tenantId: PublicId<"scp"> }>;',
    'export declare const BelongsToTenantOrPlatform: Trait<{ ownerId: PublicId<"scp"> | null }>;',
    // Made-up traits of the kinds STA-2215 found read as json: a list, a prefix-less nullable id, Translated, an enum.
    'export declare class Translated { private readonly "~translated": true; }',
    "export declare const Labelled: Trait<{ labels: string[] }>;",
    "export declare const Stamped: Trait<{ stampedBy: PublicId | null }>;",
    "export declare const Titled: Trait<{ title: Translated }>;",
    'export declare const Phase: { readonly Draft: "draft"; readonly Live: "live" };',
    "export type Phase = (typeof Phase)[keyof typeof Phase];",
    "export declare const Phased: Trait<{ phase: Phase }>;",
    "export declare function Partitioned(options: { readonly by: string; readonly interval: string; readonly premake?: number }): Trait<object>;",
    "export declare const OptionalProps: unique symbol;",
    "// A symbol-keyed trait member: the checker names it `__@OptionalProps@<id>`, which must never become a field.",
    'export declare const Timestamps: Trait<{ createdAt: Date; updatedAt: Date; [OptionalProps]?: "createdAt" }>;',
    'export declare class Collection<T extends object> { constructor(owner: object); readonly "~items"?: T; }',
    'export type Ref<T extends object> = T & { readonly "~ref": true };',
    'export type Link<T extends object> = { readonly "~link"?: T; readonly id: string };',
    "type ModelClass<M> = abstract new (...args: never[]) => M;",
    "export declare function ManyToOne<M extends object>(target: () => ModelClass<M>, options?: { readonly onDelete?: string }): (target: object, key: string) => void;",
    "export declare function OneToMany<M extends object>(target: () => ModelClass<M>, inverse: (item: M) => unknown, options?: { readonly orphanRemoval?: boolean }): (target: object, key: string) => void;",
    "",
  ].join("\n"),
};

/** Three models: a one-to-many with its inverse, a link, a getter and a relation with no decorator. */
const MODEL_SOURCES: Readonly<Record<string, string>> = {
  ...MODEL_STAND_IN,
  "src/node/models/gizmo.model.ts": [
    'import { HasPublicId, Labelled, Model, Phased, Stamped, Titled } from "@stackra/model";',
    "",
    'export class Gizmo extends Model.with(HasPublicId("gzm"), Labelled, Stamped, Titled, Phased) {}',
    "",
  ].join("\n"),
  "src/node/models/order.model.ts": [
    'import { Collection, HasPublicId, Model, OneToMany, Timestamps } from "@stackra/model";',
    'import { OrderLine } from "#node/models/order-line.model";',
    "",
    'export class Order extends Model.with(HasPublicId("ord"), Timestamps) {',
    '  status: string = "pending";',
    "",
    "  @OneToMany(() => OrderLine, (line) => line.order, { orphanRemoval: true })",
    "  lines = new Collection<OrderLine>(this);",
    "",
    "  get isOpen(): boolean {",
    '    return this.status === "pending";',
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/node/models/order-line.model.ts": [
    'import { HasPublicId, ManyToOne, Model } from "@stackra/model";',
    'import type { Link, Ref } from "@stackra/model";',
    'import { Customer } from "#node/models/customer.model";',
    'import { Order } from "#node/models/order.model";',
    "",
    'export class OrderLine extends Model.with(HasPublicId("oln")) {',
    '  @ManyToOne(() => Order, { onDelete: "cascade" })',
    "  order!: Ref<Order>;",
    "",
    "  note!: string | null;",
    "",
    "  customer!: Link<Customer> | null;",
    "",
    "  bad!: Ref<Order>;",
    "}",
    "",
  ].join("\n"),
  "src/node/models/terminal.model.ts": [
    'import { BelongsToTenant, BelongsToTenantOrPlatform, HasTypedId, Model } from "@stackra/model";',
    "",
    'export class Terminal extends Model.with(HasTypedId("trm"), BelongsToTenant, BelongsToTenantOrPlatform) {}',
    "",
  ].join("\n"),
  "src/node/models/customer.model.ts": [
    'import { HasPublicId, Model } from "@stackra/model";',
    "",
    'export class Customer extends Model.with(HasPublicId("cus")) {}',
    "",
  ].join("\n"),
  // Gen's own last output: its augmentation is not the member's, so `Customer` keeps its keys (STA-2688).
  "src/node/entities.gen.ts": [
    'import type { OptionalProps } from "@stackra/model";',
    "",
    'declare module "./models/customer.model" {',
    "  interface Customer {",
    '    [OptionalProps]?: "id";',
    "  }",
    "}",
    "",
  ].join("\n"),
  // A trait object argument with one option that is not constant (STA-1408).
  "src/node/models/entry.model.ts": [
    'import { HasPublicId, Model, Partitioned } from "@stackra/model";',
    "",
    "export class Entry extends Model.with(",
    '  HasPublicId("ent"),',
    '  Partitioned({ by: "occurredAt", interval: "month", premake: Number("2") }),',
    ") {",
    "  occurredAt!: Date;",
    "}",
    "",
  ].join("\n"),
  "src/node/models/receipt.model.ts": [
    'import { HasPublicId, Model, OptionalProps, Timestamps } from "@stackra/model";',
    "",
    'export class Receipt extends Model.with(HasPublicId("rcp"), Timestamps) {}',
    "",
    "export interface Receipt {",
    '  [OptionalProps]?: "createdAt" | "updatedAt";',
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on models", async () => {
  const root = writeFixtureMember("models", MODEL_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const entity = (name: string) => shapes.find((shape) => shape.name === name)?.entity;

  it("keeps a trait object argument's constant properties when another is not constant (STA-1408)", () => {
    expect(classes.find((declared) => declared.name === "Entry")?.traits).toEqual([
      { name: "HasPublicId", args: ["ent"] },
      { name: "Partitioned", args: [{ by: "occurredAt", interval: "month" }] },
    ]);
    expect(classes.find((declared) => declared.name === "Receipt")?.traits).toEqual([
      { name: "HasPublicId", args: ["rcp"] },
      { name: "Timestamps", args: [] },
    ]);
  });

  it("reads a trait's public id fields as public ids with their prefix, never unknown (STA-1720)", () => {
    const fields = shapes.find((shape) => shape.name === "Terminal")?.fields ?? [];
    const typeOf = (name: string) => fields.find((field) => field.name === name);
    expect(typeOf("id")?.type).toEqual({ kind: "public_id", prefix: "trm" });
    expect(typeOf("tenantId")?.type).toEqual({ kind: "public_id", prefix: "scp" });
    expect(typeOf("ownerId")).toMatchObject({
      nullable: true,
      type: { kind: "public_id", prefix: "scp" },
    });
  });

  it("reads a trait's list, prefix-less id, Translated and enum fields by their types, never json (STA-2215)", () => {
    const fields = shapes.find((shape) => shape.name === "Gizmo")?.fields ?? [];
    const typeOf = (name: string) => fields.find((field) => field.name === name);
    expect(typeOf("labels")?.type).toEqual({ kind: "array", element: { kind: "string" } });
    expect(typeOf("stampedBy")).toMatchObject({
      nullable: true,
      type: { kind: "public_id", prefix: "" },
    });
    expect(typeOf("title")?.type).toEqual({ kind: "translated", form: "value" });
    expect(typeOf("phase")?.type).toMatchObject({
      kind: "enum",
      name: "Phase",
      values: ["draft", "live"],
    });
  });

  it("reads the keys a create may leave out and the getters", () => {
    expect(entity("Order")?.optional).toEqual(["createdAt", "id", "lines", "status", "updatedAt"]);
    expect(entity("Order")?.computed).toEqual(["isOpen"]);
    expect(entity("OrderLine")?.optional).toEqual(["id"]);
    expect(entity("Customer")).toEqual({ optional: ["id"], relations: [], computed: [] });
  });

  it("leaves the keys out when the model writes its own [OptionalProps], which a generated one would redeclare (STA-1750)", () => {
    expect(entity("Receipt")?.optional).toEqual([]);
  });

  it("keeps the keys when the [OptionalProps] is gen's own, in the entities file it wrote last run (STA-2688)", () => {
    expect(entity("Customer")?.optional).toEqual(["id"]);
  });

  it("reads a one-to-many with its inverse and options", () => {
    expect(entity("Order")?.relations).toEqual([
      {
        name: "lines",
        kind: "1:m",
        target: { name: "OrderLine", from: "#node/models/order-line.model" },
        targetModule: "models",
        nullable: false,
        ref: false,
        inverse: "order",
        options: { orphanRemoval: true },
      },
    ]);
  });

  it("reads a Ref many-to-one and a nullable Link, and refuses a relation it cannot read", () => {
    expect(entity("OrderLine")?.relations).toEqual([
      {
        name: "order",
        kind: "m:1",
        target: { name: "Order", from: "#node/models/order.model" },
        targetModule: "models",
        nullable: false,
        ref: true,
        options: { onDelete: "cascade" },
      },
      {
        name: "customer",
        kind: "link",
        target: { name: "Customer", from: "#node/models/customer.model" },
        targetModule: "models",
        nullable: true,
        ref: false,
        options: {},
      },
    ]);
    expect(reader.errors.map((error) => `${error.code} ${error.subject}`)).toEqual([
      "relation_decorator_missing OrderLine.bad",
    ]);
  });
});

/** An action whose `tool: false` carries its reason, and one without. */
const TOOL_SOURCES: Readonly<Record<string, string>> = {
  "src/node/actions/open-drawer.action.ts": [
    'import { Action } from "@stackra/actions";',
    'import { ActorKind } from "@stackra/contracts";',
    "",
    "export class OpenDrawerAction extends Action({",
    '  key: "drawer.open",',
    "  actors: [ActorKind.User],",
    "  // reason: opens a physical cash drawer at the till",
    "  tool: false,",
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/node/actions/close-drawer.action.ts": [
    'import { Action } from "@stackra/actions";',
    'import { ActorKind } from "@stackra/contracts";',
    "",
    "export class CloseDrawerAction extends Action({",
    '  key: "drawer.close",',
    "  actors: [ActorKind.User],",
    "  tool: false,",
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/node/actions/hand-over.action.ts": [
    'import { Action } from "@stackra/actions";',
    'import { ActorKind } from "@stackra/contracts";',
    "",
    "export class HandOverAction extends Action({",
    '  key: "drawer.hand_over",',
    "  tool: false, // reason: hands the till to a person",
    "  actors: [ActorKind.User],",
    "}) {",
    "  async handle(): Promise<void> {}",
    "",
    "  private start(runner: { run(...args: unknown[]): unknown }): void {",
    "    runner.run(HandOverWorkflow, {});",
    "    runner.run<Page<{ till: string }>>(CountTillWorkflow, {});",
    "    runner.run(async () => {});",
    "  }",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on tool reasons", async () => {
  const root = writeFixtureMember("tools", TOOL_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const options = (name: string) => classes.find((declared) => declared.name === name)?.options;
  const workflows = (name: string) => classes.find((declared) => declared.name === name)?.workflows;

  it("reads the `// reason:` line above `tool: false` as `toolReason`", () => {
    expect(options("OpenDrawerAction")).toMatchObject({
      tool: false,
      toolReason: "opens a physical cash drawer at the till",
    });
  });

  it("reads a trailing `// reason:` comment on the `tool: false` line too", () => {
    expect(options("HandOverAction")).toMatchObject({
      tool: false,
      toolReason: "hands the till to a person",
    });
  });

  it("leaves `toolReason` out when no reason is written", () => {
    expect(options("CloseDrawerAction")?.["toolReason"]).toBeUndefined();
  });

  it("records the workflow classes a body passes first to `.run(`, typed or not, and nothing else (ADR 0101)", () => {
    expect(workflows("HandOverAction")).toEqual(["HandOverWorkflow", "CountTillWorkflow"]);
    expect(workflows("CloseDrawerAction")).toBeUndefined();
  });
});

/** Queries that read above L1 and say why: on the permission, on the key, and not at all. */
const RISK_SOURCES: Readonly<Record<string, string>> = {
  "src/node/queries/load-secret.query.ts": [
    'import { Query } from "@stackra/actions";',
    'import { ActorKind } from "@stackra/contracts";',
    "",
    "export class LoadSecretQuery extends Query({",
    '  key: "secret.load",',
    "  // reason: returns the connection's credentials to the owning service",
    "  permission: SecretPermissions.resolve,",
    "  actors: [ActorKind.Service],",
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/node/queries/get-export.query.ts": [
    'import { Query } from "@stackra/actions";',
    "",
    "export class GetExportQuery extends Query({",
    '  key: "export.get", // reason: hands out the tenant\'s whole evidence',
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/node/queries/list-exports.query.ts": [
    'import { Query } from "@stackra/actions";',
    "",
    "export class ListExportsQuery extends Query({",
    '  key: "export.list",',
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on query risk reasons", async () => {
  const root = writeFixtureMember("risk-reasons", RISK_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const options = (name: string) => classes.find((declared) => declared.name === name)?.options;

  it("reads the `// reason:` above `permission` as `riskReason`", () => {
    expect(options("LoadSecretQuery")?.["riskReason"]).toBe(
      "returns the connection's credentials to the owning service",
    );
  });

  it("reads a trailing `// reason:` on `key` for a derived permission", () => {
    expect(options("GetExportQuery")?.["riskReason"]).toBe("hands out the tenant's whole evidence");
  });

  it("leaves `riskReason` out when none is written", () => {
    expect(options("ListExportsQuery")?.["riskReason"]).toBeUndefined();
  });
});

/** A driver over the package's own abstract base, which names the port (native-modules gate, 2026-10-29). */
const BASE_DRIVER_SOURCES: Readonly<Record<string, string>> = {
  "src/contracts/ports/printer.port.ts": [
    "export abstract class Printer {",
    "  abstract print(text: string): Promise<void>;",
    "}",
    "",
  ].join("\n"),
  "src/core/drivers/network-printer.driver.ts": [
    'import { Driver } from "@stackra/container";',
    'import { Printer } from "#contracts/ports/printer.port";',
    "",
    "export abstract class NetworkPrinterDriver extends Driver(Printer) {",
    "  async print(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/drivers/epson-printer.driver.ts": [
    'import { NetworkPrinterDriver } from "#core/drivers/network-printer.driver";',
    "",
    "export class EpsonPrinterDriver extends NetworkPrinterDriver {}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a driver over its package's own base", async () => {
  const root = writeFixtureMember("base-driver", BASE_DRIVER_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const declared = (name: string) => classes.find((candidate) => candidate.name === name);

  it("takes the port from the base's Driver(Port), so the subclass stays a candidate", () => {
    expect(declared("EpsonPrinterDriver")).toMatchObject({
      kind: "driver",
      partner: { name: "Printer" },
    });
  });

  it("still marks the base abstract, so it is never a candidate itself", () => {
    expect(declared("NetworkPrinterDriver")).toMatchObject({ kind: "driver", abstract: true });
  });
});

/** A field typed with an `Enum.of` that a workspace package declares, read through its build (STA-1663). */
const SHARED_ENUM_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@acme/shared/package.json": JSON.stringify({
    name: "@acme/shared",
    types: "./index.d.ts",
  }),
  "node_modules/@acme/shared/index.d.ts": [
    'import type { Enum } from "@stackra/contracts";',
    'export declare const ChannelKind: Enum.Of<{ readonly Online: "online"; readonly Pos: "pos" }>;',
    "export type ChannelKind = Enum.Value<typeof ChannelKind>;",
    "",
  ].join("\n"),
  "src/core/schemas/order-channel.schema.ts": [
    'import { ChannelKind } from "@acme/shared";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class OrderChannel extends Schema {",
    "  channelKind!: ChannelKind;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on an enum from a workspace package", async () => {
  const root = writeFixtureMember("shared-enum", SHARED_ENUM_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const codes = reader.errors.map((error) => error.code);
  host.close();

  it("reads its codes instead of refusing it as an unknown type", () => {
    expect(shapes.find((shape) => shape.name === "OrderChannel")?.fields[0]?.type).toEqual({
      kind: "enum",
      name: "ChannelKind",
      values: ["online", "pos"],
    });
    expect(codes).not.toContain("shape_unknown_type");
  });
});

/** An `Enum.of` whose cases name constants, one imported and one a `const` tuple element (STA-3949). */
const CONSTANT_ENUM_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@acme/headers/package.json": JSON.stringify({
    name: "@acme/headers",
    types: "./index.d.ts",
  }),
  "node_modules/@acme/headers/index.d.ts": [
    'export declare const REQUEST_ID_HEADER = "x-request-id";',
    'export declare const LEGACY_HEADERS: readonly ["x-old-request-id"];',
    "",
  ].join("\n"),
  "src/contracts/enums/edge-header.enum.ts": [
    'import { LEGACY_HEADERS, REQUEST_ID_HEADER } from "@acme/headers";',
    'import { Enum } from "@stackra/contracts";',
    'const LOCAL = "x-local";',
    "export const EdgeHeader = Enum.of({",
    '  Scope: "x-tenant",',
    "  RequestId: REQUEST_ID_HEADER,",
    "  LegacyRequestId: LEGACY_HEADERS[0],",
    "  Local: [LOCAL, { note: 1 }],",
    "});",
    "export type EdgeHeader = Enum.Value<typeof EdgeHeader>;",
    "",
  ].join("\n"),
};

describe("createSourceReader on an Enum.of whose cases name constants", async () => {
  const root = writeFixtureMember("constant-enum", CONSTANT_ENUM_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const enums = reader.sources.flatMap((file) => reader.enums(file));
  host.close();

  it("reads each case as the constant's string value, never the constant's name", () => {
    expect(enums.find((found) => found.name === "EdgeHeader")?.values).toEqual([
      "x-tenant",
      "x-request-id",
      "x-old-request-id",
      "x-local",
    ]);
  });
});

/** A field typed with an enum of a consumed service, imported from its client before gen writes it (STA-1663). */
const CLIENT_ENUM_SOURCES: Readonly<Record<string, string>> = {
  "src/core/schemas/resolved-barcode.schema.ts": [
    'import type { WeighedKind } from "#stackra/clients/catalogue";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class ResolvedBarcode extends Schema {",
    "  weighed!: WeighedKind;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on an enum of a consumed service", async () => {
  // A client this member's earlier gen wrote, now stale: the manifest, not the client, is the source.
  const root = writeFixtureMember("sales", {
    ...CLIENT_ENUM_SOURCES,
    ".stackra/gen/clients/catalogue.ts": [
      'import { Enum } from "@stackra/contracts";',
      'export const WeighedKind = Enum.of({ Weight: "weight" });',
      "export type WeighedKind = Enum.Value<typeof WeighedKind>;",
      "",
    ].join("\n"),
  });
  // The catalogue service's committed manifest beside the member; no client is generated yet.
  mkdirSync(join(dirname(root), "catalogue"), { recursive: true });
  writeFileSync(
    join(dirname(root), "catalogue", "stackra.manifest.json"),
    JSON.stringify({
      member: "catalogue",
      package: "@fixture/catalogue",
      version: "1.0.0",
      schemas: { "catalogue.WeighedKind": { type: "string", enum: ["weight", "count"] } },
    }),
  );
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const codes = reader.errors.map((error) => error.code);
  host.close();

  it("reads its codes from the service's committed manifest, over a stale client", () => {
    expect(shapes.find((shape) => shape.name === "ResolvedBarcode")?.fields[0]?.type).toEqual({
      kind: "enum",
      name: "WeighedKind",
      values: ["weight", "count"],
    });
    expect(codes).not.toContain("shape_unknown_type");
  });
});

/** An enum of a workspace package whose `.` entry is its own gen's barrel, not written yet (STA-1663). */
const UNBUILT_PACKAGE_ENUM_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@acme/packs/package.json": JSON.stringify({
    name: "@acme/packs",
    exports: { ".": "./.stackra/entry/index.ts" },
  }),
  "node_modules/@acme/packs/stackra.manifest.json": JSON.stringify({
    member: "packs",
    package: "@acme/packs",
    version: "0.1.0",
    schemas: { "setup.SetupSeedKind": { type: "string", enum: ["reason_code", "role_preset"] } },
  }),
  "src/core/schemas/setup-record.schema.ts": [
    'import type { SetupSeedKind } from "@acme/packs";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class SetupRecord extends Schema {",
    "  kind!: SetupSeedKind;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on an enum of a package whose entry is not generated yet", async () => {
  const root = writeFixtureMember("catalogue", UNBUILT_PACKAGE_ENUM_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const codes = reader.errors.map((error) => error.code);
  host.close();

  it("reads its codes from the package's committed manifest", () => {
    expect(shapes.find((shape) => shape.name === "SetupRecord")?.fields[0]?.type).toEqual({
      kind: "enum",
      name: "SetupSeedKind",
      values: ["reason_code", "role_preset"],
    });
    expect(codes).not.toContain("shape_unknown_type");
  });
});

/** The same, for a package that commits no manifest either: its `Enum.of` source under `src/core` (STA-1663). */
const UNBUILT_PACKAGE_SOURCE_ENUM: Readonly<Record<string, string>> = {
  "node_modules/@acme/commerce-packs/package.json": JSON.stringify({
    name: "@acme/commerce-packs",
    exports: { ".": "./.stackra/entry/index.ts" },
  }),
  "node_modules/@acme/commerce-packs/src/contracts/types/provider-mode.type.ts":
    'export type ProviderMode = "live" | "test";\n',
  "node_modules/@acme/commerce-packs/src/core/enums/provider-mode.enum.ts": [
    'import { Enum } from "@stackra/contracts";',
    "",
    "export const ProviderMode = Enum.of({",
    "  /** Real money. */",
    '  Live: "live",',
    '  Test: ["test", { label: "Sandbox: no money" }],',
    "});",
    "",
  ].join("\n"),
  "src/core/schemas/card-terminal.schema.ts": [
    'import type { ProviderMode } from "@acme/commerce-packs";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class CardTerminal extends Schema {",
    "  mode!: ProviderMode;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on an enum of a package with neither its entry nor a manifest", async () => {
  const root = writeFixtureMember("sales", UNBUILT_PACKAGE_SOURCE_ENUM);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const codes = reader.errors.map((error) => error.code);
  host.close();

  it("reads its codes from the Enum.of in the package's source for that entry", () => {
    expect(shapes.find((shape) => shape.name === "CardTerminal")?.fields[0]?.type).toEqual({
      kind: "enum",
      name: "ProviderMode",
      values: ["live", "test"],
    });
    expect(codes).not.toContain("shape_unknown_type");
  });
});

/** A default naming the cases of a consumed service's enum, imported from its client before gen writes it (STA-1697). */
const CLIENT_ENUM_CASE_SOURCES: Readonly<Record<string, string>> = {
  "src/core/schemas/loyalty-settings-view.schema.ts": [
    'import { ChannelKind } from "#stackra/clients/sales";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class LoyaltySettingsView extends Schema {",
    "  earnChannels: ChannelKind[] = [ChannelKind.Till, ChannelKind.Online];",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a default naming a consumed service's enum cases", async () => {
  const root = writeFixtureMember("customers", CLIENT_ENUM_CASE_SOURCES);
  mkdirSync(join(dirname(root), "sales"), { recursive: true });
  writeFileSync(
    join(dirname(root), "sales", "stackra.manifest.json"),
    JSON.stringify({
      member: "sales",
      package: "@fixture/sales",
      version: "1.0.0",
      schemas: {
        "orders.ChannelKind": { type: "string", enum: ["till", "online", "marketplace"] },
      },
    }),
  );
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const codes = reader.errors.map((error) => error.code);
  host.close();

  it("reads each case's code from the service's committed manifest", () => {
    const field = shapes.find((shape) => shape.name === "LoyaltySettingsView")?.fields[0];
    expect(field?.default?.value).toEqual(["till", "online"]);
    expect(codes).not.toContain("shape_default_not_constant");
  });
});

/** A driver over another package's abstract base, whose port that package imports by its own `#contracts` path. */
const PACKAGE_BASE_DRIVER_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/printer-fixture/package.json": JSON.stringify({
    name: "@stackra/printer-fixture",
    type: "module",
    imports: { "#contracts/*": "./src/contracts/*.ts" },
    exports: {
      ".": { "@stackra/source": "./src/core/index.ts" },
      "./contracts": { "@stackra/source": "./src/contracts/index.ts" },
    },
  }),
  "node_modules/@stackra/printer-fixture/src/contracts/index.ts": [
    "export abstract class Printer {",
    "  abstract print(text: string): Promise<void>;",
    "}",
    "",
  ].join("\n"),
  "node_modules/@stackra/printer-fixture/src/core/index.ts": [
    'import { Driver } from "@stackra/container";',
    'import { Printer } from "#contracts/index";',
    "",
    "export abstract class NetworkPrinterDriver extends Driver(Printer) {",
    "  async print(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/core/drivers/epson-printer.driver.ts": [
    'import { NetworkPrinterDriver } from "@stackra/printer-fixture";',
    "",
    "export class EpsonPrinterDriver extends NetworkPrinterDriver {}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a driver over another package's base", async () => {
  const root = writeFixtureMember("package-base-driver", PACKAGE_BASE_DRIVER_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it("imports the port from that package's entry, never its own `#contracts` path", () => {
    expect(classes.find((candidate) => candidate.name === "EpsonPrinterDriver")).toMatchObject({
      kind: "driver",
      partner: { name: "Printer", from: "@stackra/printer-fixture/contracts" },
    });
  });
});

/**
 * SHIP's webhook events typed by a hosted connector's integration, `import type`d from its `/node` entry, whose types
 * the checker cannot resolve here (no such package is installed): the regression of `integration: Importedunknown3`.
 */
const HOSTED_WEBHOOK_SOURCES: Readonly<Record<string, string>> = {
  "src/core/events/quiqup-order-updated.event.ts": [
    'import type { QuiqupIntegration } from "@figentra/ship-connector-quiqup/node";',
    'import { WebhookEvent } from "@stackra/events";',
    "",
    'export class QuiqupOrderUpdated extends WebhookEvent<QuiqupIntegration>({ type: "order" }) {}',
    "",
  ].join("\n"),
  "src/core/events/bosta-delivery-updated.event.ts": [
    'import type { BostaIntegration as Bosta } from "@figentra/ship-connector-bosta/node";',
    'import { WebhookEvent } from "@stackra/events";',
    "",
    'export class BostaDeliveryUpdated extends WebhookEvent<Bosta>({ type: "delivery" }) {}',
    "",
  ].join("\n"),
  // installed, but its `/node` types are not built: the import resolves to a module the checker cannot read
  "node_modules/@figentra/ship-connector-oto/package.json": JSON.stringify({
    name: "@figentra/ship-connector-oto",
    type: "module",
    exports: { "./node": { types: "./dist/node.d.mts", default: "./dist/node.mjs" } },
  }),
  "src/core/events/oto-shipment-updated.event.ts": [
    'import type { OtoIntegration } from "@figentra/ship-connector-oto/node";',
    'import { WebhookEvent } from "@stackra/events";',
    "",
    'export class OtoShipmentUpdated extends WebhookEvent<OtoIntegration>({ type: "shipment" }) {}',
    "",
  ].join("\n"),
};

describe("createSourceReader on a webhook event typed by a hosted package's integration", async () => {
  const root = writeFixtureMember("hosted-webhook-events", HOSTED_WEBHOOK_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  // The fixture member's `@stackra/events` stand-in must declare `WebhookEvent`, or no event here is read at all.
  it("reads every fixture event, so a stand-in without WebhookEvent fails here first", () => {
    expect(
      classes
        .filter((candidate) => candidate.kind === "webhook_event")
        .map((candidate) => candidate.name)
        .toSorted(),
    ).toEqual(["BostaDeliveryUpdated", "OtoShipmentUpdated", "QuiqupOrderUpdated"]);
  });

  it("names the integration as imported, never `unknown`, from the package's entry", () => {
    expect(
      classes.find((candidate) => candidate.name === "QuiqupOrderUpdated")?.partner,
    ).toMatchObject({ name: "QuiqupIntegration", from: "@figentra/ship-connector-quiqup/node" });
  });

  it("names an aliased import by the name the package exports", () => {
    expect(
      classes.find((candidate) => candidate.name === "BostaDeliveryUpdated")?.partner,
    ).toMatchObject({ name: "BostaIntegration", from: "@figentra/ship-connector-bosta/node" });
  });

  it("names the integration of an installed package whose types are not built", () => {
    expect(
      classes.find((candidate) => candidate.name === "OtoShipmentUpdated")?.partner,
    ).toMatchObject({ name: "OtoIntegration", from: "@figentra/ship-connector-oto/node" });
  });

  it("reads each event as a webhook event", () => {
    expect(
      classes.map((candidate) => [candidate.name, candidate.kind, candidate.partner?.name]),
    ).toEqual(
      expect.arrayContaining([
        ["QuiqupOrderUpdated", "webhook_event", "QuiqupIntegration"],
        ["BostaDeliveryUpdated", "webhook_event", "BostaIntegration"],
        ["OtoShipmentUpdated", "webhook_event", "OtoIntegration"],
      ]),
    );
  });

  it("refuses no partner it could name", () => {
    expect(reader.errors.map((error) => error.code)).not.toContain("partner_unresolved");
  });
});

/** Per-locale and upload fields (STA-1218), with stand-ins for `@stackra/model` and `@stackra/media`. */
const VOCABULARY_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/model/package.json": JSON.stringify({
    name: "@stackra/model",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/model/index.d.ts": [
    "export declare class Translated {",
    "  private constructor();",
    "  readonly values: Readonly<Record<string, string>>;",
    "}",
    "",
  ].join("\n"),
  "node_modules/@stackra/media/package.json": JSON.stringify({
    name: "@stackra/media",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/media/index.d.ts": [
    'export declare abstract class BucketBase { protected readonly "~kind": "bucket"; }',
    "export declare function Bucket(options: Readonly<Record<string, unknown>>): abstract new () => BucketBase;",
    'export type Upload<B extends BucketBase = BucketBase> = { readonly id: string; readonly "~bucket"?: B };',
    "",
  ].join("\n"),
  "src/core/buckets/photos.bucket.ts": [
    'import { Bucket } from "@stackra/media";',
    "export class PhotosBucket extends Bucket({}) {}",
    "",
  ].join("\n"),
  "src/core/schemas/listing.schema.ts": [
    'import type { Upload } from "@stackra/media";',
    'import type { Translated } from "@stackra/model";',
    'import { Schema, Str, type TranslatedStrings } from "@stackra/validation";',
    'import type { PhotosBucket } from "#core/buckets/photos.bucket";',
    "",
    "class NotABucket {}",
    "",
    "export class Listing extends Schema {",
    "  @Str({ max: 200 })",
    "  title!: Translated;",
    "  description!: Translated | null;",
    "  label!: TranslatedStrings;",
    "  photo!: Upload<PhotosBucket>;",
    "  anything!: Upload;",
    "  wrong!: Upload<NotABucket>;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on translated and upload fields", async () => {
  const root = writeFixtureMember("vocabulary", VOCABULARY_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  for (const file of reader.sources) reader.classes(file);
  host.close();
  const listing = shapes.find((shape) => shape.name === "Listing");
  const field = (name: string) => listing?.fields.find((candidate) => candidate.name === name);

  it("reads Translated and TranslatedStrings as the translated kind, @Str included", () => {
    expect(field("title")).toMatchObject({
      type: { kind: "translated", form: "value" },
      nullable: false,
      rules: [{ name: "Str", options: { max: 200 } }],
    });
    expect(field("description")).toMatchObject({
      type: { kind: "translated", form: "value" },
      nullable: true,
    });
    expect(field("label")?.type).toEqual({ kind: "translated", form: "strings" });
  });

  it("reads Upload<Bucket> as the upload kind with its bucket", () => {
    expect(field("photo")?.type).toEqual({ kind: "upload", bucket: "PhotosBucket" });
    expect(field("anything")?.type).toEqual({ kind: "upload" });
  });

  it("refuses an Upload whose argument is not a Bucket class, and nothing else", () => {
    const subjects = reader.errors
      .filter((error) => error.code === "shape_unknown_type")
      .map((error) => error.subject);
    expect(subjects).toEqual(["Listing.wrong"]);
    expect(reader.errors.some((error) => error.code === "shape_decorator_type_mismatch")).toBe(
      false,
    );
  });
});

/** The forms the OS gen pass of 2026-10-26 refused that gen now reads (STA-1283). */
const GEN_PASS_SOURCES: Readonly<Record<string, string>> = {
  "src/core/constants/meter-code.constant.ts": "export const METER_CODE = /^[a-z_]+$/;\n",
  "src/core/schemas/grant.schema.ts": [
    'import type { PublicId } from "@stackra/contracts";',
    'import { Schema, Str } from "@stackra/validation";',
    'import { METER_CODE } from "#core/constants/meter-code.constant";',
    "",
    "export class Grant extends Schema {",
    "  principalId!: PublicId;",
    '  listId!: PublicId<"crl" | "prl">;',
    "  @Str({ max: 40 })",
    "  subjectId!: PublicId;",
    "  labels!: Readonly<Record<string, string>>;",
    "  @Str({ pattern: METER_CODE })",
    "  meter!: string;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/base-limits.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    "",
    "export class BaseLimits extends Schema {",
    '  levels: string[] = ["tenant"];',
    "  errors: Record<string, boolean> = { enabled: false };",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/limits.schema.ts": [
    'import { BaseLimits } from "#core/schemas/base-limits.schema";',
    "",
    "export class Limits extends BaseLimits {",
    '  override levels = [...this.levels, "location"];',
    "  override errors = { ...this.errors, sampled: true };",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on the OS gen pass forms", async () => {
  const root = writeFixtureMember("gen-pass", GEN_PASS_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  for (const file of reader.sources) reader.classes(file);
  host.close();
  const field = (shape: string, name: string) =>
    shapes
      .find((candidate) => candidate.name === shape)
      ?.fields.find((candidate) => candidate.name === name);

  it("reads a bare PublicId as any prefix and a prefix union as its prefixes", () => {
    expect(field("Grant", "principalId")?.type).toEqual({ kind: "public_id", prefix: "" });
    expect(field("Grant", "listId")?.type).toEqual({
      kind: "public_id",
      prefix: "",
      prefixes: ["crl", "prl"],
    });
    expect(reader.errors.some((error) => error.code === "shape_unknown_type")).toBe(false);
  });

  it("reads a decorated bare PublicId the same way, refusing only the decorator", () => {
    expect(field("Grant", "subjectId")?.type).toEqual({ kind: "public_id", prefix: "" });
    const mismatch = reader.errors.find((error) => error.subject === "Grant.subjectId");
    expect(mismatch?.code).toBe("shape_decorator_type_mismatch");
    expect(mismatch?.message).toContain("public_id");
  });

  it("unwraps Readonly<Record> and takes an imported regular expression as a constant", () => {
    expect(field("Grant", "labels")?.type).toEqual({ kind: "record", value: { kind: "string" } });
    expect(field("Grant", "meter")?.rules).toEqual([
      { name: "Str", options: { pattern: { $regex: "^[a-z_]+$", flags: "" } } },
    ]);
    expect(reader.errors.some((error) => error.code === "shape_rule_not_constant")).toBe(false);
  });

  it("extends a base default spread from `this.<field>` in an override", () => {
    expect(field("Limits", "levels")?.default?.value).toEqual(["tenant", "location"]);
    expect(field("Limits", "errors")?.default?.value).toEqual({ enabled: false, sampled: true });
    expect(reader.errors.some((error) => error.code === "shape_default_not_constant")).toBe(false);
  });
});

/** Stand-in packages: one ships `X$` from `.` and `./contracts`, one ships none (its `ScopeRef$` lives in the first). */
const SHIPPED_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/geo-fixture/package.json": JSON.stringify({
    name: "@stackra/geo-fixture",
    exports: {
      ".": { types: "./index.d.ts" },
      "./contracts": { types: "./contracts.d.ts" },
    },
  }),
  "node_modules/@stackra/geo-fixture/index.d.ts": [
    "export interface Address { line1: string }",
    "export type Condition = { all: Condition[] } | { fact: string };",
    "export declare const Address$: unknown;",
    "declare const CONDITION_SCHEMA: unknown;",
    "export { CONDITION_SCHEMA as Condition$ };",
    "export declare const ScopeRef$: unknown;",
    "",
  ].join("\n"),
  "node_modules/@stackra/geo-fixture/contracts.d.ts": [
    'export type Audience = "all" | "staff";',
    "export declare const Audience$: unknown;",
    "",
  ].join("\n"),
  "node_modules/@stackra/kernel-fixture/package.json": JSON.stringify({
    name: "@stackra/kernel-fixture",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/kernel-fixture/index.d.ts": [
    "export interface ScopeRef { id: string }",
    "export interface Plain { id: string }",
    "",
  ].join("\n"),
  "src/core/schemas/site.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import type { Address, Condition } from "@stackra/geo-fixture";',
    'import type { Audience } from "@stackra/geo-fixture/contracts";',
    'import type { Plain, ScopeRef } from "@stackra/kernel-fixture";',
    "",
    "export class Site extends Schema {",
    "  address!: Address;",
    "  rule!: Condition;",
    "  audience!: Audience | null;",
    "  scopes!: ScopeRef[];",
    "  plain!: Plain;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on fields typed with a package's shipped schema", async () => {
  const root = writeFixtureMember("shipped", SHIPPED_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();
  const field = (name: string) =>
    shapes
      .find((candidate) => candidate.name === "Site")
      ?.fields.find((candidate) => candidate.name === name);

  it("reads an interface, an alias union and a contracts alias as `shipped` from their entry", () => {
    expect(field("address")?.type).toEqual({
      kind: "shipped",
      name: "Address",
      from: "@stackra/geo-fixture",
    });
    expect(field("rule")?.type).toEqual({
      kind: "shipped",
      name: "Condition",
      from: "@stackra/geo-fixture",
    });
    expect(field("audience")?.type).toEqual({
      kind: "shipped",
      name: "Audience",
      from: "@stackra/geo-fixture/contracts",
    });
    expect(field("audience")?.nullable).toBe(true);
  });

  it("finds a schema another package ships for the type", () => {
    expect(field("scopes")?.type).toEqual({
      kind: "array",
      element: { kind: "shipped", name: "ScopeRef", from: "@stackra/geo-fixture" },
    });
  });

  it("still refuses a package type nobody ships a schema for, and only that one", () => {
    const unknown = reader.errors.filter((error) => error.code === "shape_unknown_type");
    expect(unknown.map((error) => error.subject)).toEqual(["Site.plain"]);
  });
});

/** A hatch that uses an imported helper, and files that import generated clients (STA-1293). */
const IMPORT_SOURCES: Readonly<Record<string, string>> = {
  "src/core/schemas/origin.schema.ts": [
    'import { countryCode, Field, Schema } from "@stackra/validation";',
    'import { z as zed } from "zod";',
    "",
    "export class Origin extends Schema {",
    "  // reason: the region check is countryCode()'s",
    "  @Field(countryCode().nullable())",
    "  country: string | null = null;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/link.schema.ts": [
    'import type { Url } from "@stackra/contracts";',
    'import { Field, Schema } from "@stackra/validation";',
    'import { type ZodType, z } from "zod";',
    "",
    "export class Link extends Schema {",
    "  // reason: any absolute URL the type allows",
    '  @Field(z.custom<Url>((value) => typeof value === "string") as ZodType<Url>)',
    "  href!: Url;",
    "}",
    "",
  ].join("\n"),
  "src/core/functions/storefront.function.ts": [
    'import { StorefrontSearchQuery } from "#stackra/clients/channels";',
    "export const storefront = () => StorefrontSearchQuery;",
    "",
  ].join("\n"),
  "src/core/functions/__tests__/storefront.function.test.ts": [
    'import { WishlistView } from "#stackra/clients/customers";',
    'import { StorefrontSearchQuery } from "#stackra/clients/channels";',
    "export const used = [WishlistView, StorefrontSearchQuery];",
    "",
  ].join("\n"),
};

describe("createSourceReader on hatch and client imports", async () => {
  const root = writeFixtureMember("imports", IMPORT_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const clientImports = reader.clientImports();
  host.close();

  it("carries the named imports a hatch's source uses, and only those", () => {
    const country = shapes.find((shape) => shape.name === "Origin")?.fields[0];
    expect(country?.nullable).toBe(true);
    expect(country?.type).toEqual({
      kind: "hatch",
      source: "countryCode().nullable()",
      imports: [["countryCode", "@stackra/validation"]],
    });
  });

  it("marks the type-only imports a hatch's source uses", () => {
    expect(shapes.find((shape) => shape.name === "Link")?.fields[0]?.type).toMatchObject({
      kind: "hatch",
      imports: [
        ["Url", "@stackra/contracts", true],
        ["ZodType", "zod", true],
        ["z", "zod"],
      ],
    });
  });

  it("lists each service any own file imports a client from, tests included, at its first file", () => {
    expect(clientImports).toEqual([
      { service: "channels", file: "src/core/functions/__tests__/storefront.function.test.ts" },
      { service: "customers", file: "src/core/functions/__tests__/storefront.function.test.ts" },
    ]);
  });
});

/** A package config over an options class, overridden by the member (OS console telemetry, tenancy scope; STA-1296). */
const OVERRIDE_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/telemetry-fixture/package.json": JSON.stringify({
    name: "@stackra/telemetry-fixture",
    exports: { ".": { "@stackra/source": "./index.ts" } },
  }),
  "node_modules/@stackra/telemetry-fixture/index.ts": [
    'import { Config } from "@stackra/config";',
    'import { Schema } from "@stackra/validation";',
    "",
    "export class TelemetryOptions extends Schema {",
    "  errors: { enabled: boolean; sampleRate: number } = { enabled: false, sampleRate: 1 };",
    '  levels: string[] = ["platform"];',
    '  queue: string = "default";',
    "  scopes: { key: string }[] = [];",
    "  hint: string | null = null;",
    "}",
    "",
    "export class TelemetryConfig extends Config({ schema: TelemetryOptions }) {}",
    "",
    'export const TENANT_LEVEL: { key: string } = Object.freeze({ key: "tenant" });',
    "",
  ].join("\n"),
  "src/config/telemetry.config.ts": [
    'import { TENANT_LEVEL, TelemetryConfig as BaseTelemetryConfig } from "@stackra/telemetry-fixture";',
    'import { I18n } from "#stackra/i18n";',
    'import { Queues } from "#stackra/queues";',
    "",
    "export class TelemetryConfig extends BaseTelemetryConfig {",
    "  override errors = { ...this.errors, enabled: true };",
    '  override levels: BaseTelemetryConfig["levels"] = [...this.levels, "tenant"];',
    "  override scopes = [...this.scopes, TENANT_LEVEL];",
    "  override hint = I18n.pages.settings.hint;",
    "  override queue = Queues.LedgerClose;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a package config override", async () => {
  const root = writeFixtureMember("override", OVERRIDE_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();
  const field = (name: string) =>
    shapes
      .find((candidate) => candidate.name === "TelemetryConfig")
      ?.fields.find((candidate) => candidate.name === name);

  it("takes each overridden field from the options class, with no type refusal", () => {
    expect(shapes.find((candidate) => candidate.name === "TelemetryConfig")?.base).toEqual({
      kind: "package",
      name: "TelemetryConfig",
      from: "@stackra/telemetry-fixture",
    });
    expect(field("levels")?.type).toEqual({ kind: "array", element: { kind: "string" } });
    expect(reader.errors.some((error) => error.code === "shape_unknown_type")).toBe(false);
  });

  it("extends the options class's defaults through `this.<field>` and reads shared constants", () => {
    expect(field("errors")?.default?.value).toEqual({ enabled: true, sampleRate: 1 });
    expect(field("levels")?.default?.value).toEqual(["platform", "tenant"]);
    expect(field("scopes")?.default?.value).toEqual([{ key: "tenant" }]);
    expect(field("hint")?.default?.value).toBe("pages::settings.hint");
    expect(field("queue")?.default?.value).toBe("ledger_close");
    expect(reader.errors.some((error) => error.code === "shape_default_not_constant")).toBe(false);
  });
});

/** A member that never imports the package shipping the schema of a type it uses (STA-1296). */
const DISK_SOURCES: Readonly<Record<string, string>> = {
  "package.json": JSON.stringify({
    name: "@fixture/ledger",
    version: "1.0.0",
    type: "module",
    dependencies: { "@stackra/ledger-ship-fixture": "workspace:*" },
  }),
  "node_modules/@stackra/ledger-kernel-fixture/package.json": JSON.stringify({
    name: "@stackra/ledger-kernel-fixture",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/ledger-kernel-fixture/index.d.ts":
    "export interface Ledger { id: string }\n",
  "node_modules/@stackra/ledger-ship-fixture/package.json": JSON.stringify({
    name: "@stackra/ledger-ship-fixture",
    exports: { ".": { types: "./index.d.ts" } },
  }),
  "node_modules/@stackra/ledger-ship-fixture/index.d.ts": [
    "declare const LEDGER_SCHEMA: unknown;",
    "export { LEDGER_SCHEMA as Ledger$, type LEDGER_SCHEMA as Hidden$ };",
    "",
  ].join("\n"),
  "src/core/schemas/book.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import type { Ledger } from "@stackra/ledger-kernel-fixture";',
    "",
    "export class Book extends Schema {",
    "  ledger!: Ledger;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a shipped schema the program never loaded", async () => {
  const root = writeFixtureMember("ledger", DISK_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();

  it("finds `X$` in a declared package's barrel on disk", () => {
    expect(shapes[0]?.fields[0]?.type).toEqual({
      kind: "shipped",
      name: "Ledger",
      from: "@stackra/ledger-ship-fixture",
    });
    expect(reader.errors.some((error) => error.code === "shape_unknown_type")).toBe(false);
  });
});

/** The quality-gate forms the reader refuses (STA-1306), with stand-ins for `@stackra/panel` and `@stackra/config`. */
const GATE_SOURCES: Readonly<Record<string, string>> = {
  ...MODEL_STAND_IN,
  "node_modules/@stackra/panel/package.json": JSON.stringify({
    name: "@stackra/panel",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/panel/index.d.ts": [
    'export declare abstract class ResourceBase { protected readonly "~kind": "resource"; }',
    "export declare function Resource<M extends object>(options?: object): abstract new () => ResourceBase;",
    "",
  ].join("\n"),
  "node_modules/@stackra/config/package.json": JSON.stringify({
    name: "@stackra/config",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/config/index.d.ts":
    "export declare function Secret(name: string): (target: object, key: string) => void;\n",
  "src/node/models/customer.model.ts": [
    'import { HasPublicId, Model } from "@stackra/model";',
    "",
    'export class Customer extends Model.with(HasPublicId("cus")) {}',
    "",
  ].join("\n"),
  "src/node/models/policy.model.ts": [
    'import { HasPublicId, Model } from "@stackra/model";',
    "",
    'export class Policy extends Model.with(HasPublicId("pol")) {}',
    "",
  ].join("\n"),
  "src/node/resources/customer.resource.ts": [
    'import { Resource } from "@stackra/panel";',
    'import { Customer } from "#node/models/customer.model";',
    "",
    "export class CustomerResource extends Resource<Customer>({}) {}",
    "",
  ].join("\n"),
  "src/node/resources/order.resource.ts": [
    'import { Resource } from "@stackra/panel";',
    'import { Customer } from "#node/models/customer.model";',
    "",
    "export class OrderResource extends Resource<Customer>({}) {}",
    "",
  ].join("\n"),
  "src/core/schemas/vault-options.schema.ts": [
    'import { Secret } from "@stackra/config";',
    'import { Schema } from "@stackra/validation";',
    "",
    'const NAME = String("RESEND_API_KEY");',
    "",
    "export class VaultOptions extends Schema {",
    '  @Secret("RESEND_API_KEY")',
    "  named!: string;",
    "",
    "  @Secret(NAME)",
    "  computed!: string;",
    "",
    '  @Secret("resend-key")',
    "  lower!: string;",
    "}",
    "",
  ].join("\n"),
  "src/core/services/plain.service.ts": "export class PlainService {}\n",
  "src/contracts/ports/wrong-key.port.ts": [
    'import { Port } from "@stackra/contracts";',
    "export abstract class WrongKey extends Port {",
    '  declare readonly "~key": "gate-way.WrongKey";',
    "}",
    "",
  ].join("\n"),
  "src/contracts/ports/right-key.port.ts": [
    'import { Port } from "@stackra/contracts";',
    "export abstract class RightKey extends Port {",
    '  declare readonly "~key": "gate.RightKey";',
    "}",
    "",
  ].join("\n"),
  "src/contracts/ports/no-key.port.ts": [
    'import { Port } from "@stackra/contracts";',
    "export abstract class NoKey extends Port {}",
    "",
  ].join("\n"),
};

describe("createSourceReader on the quality-gate forms (STA-1306)", async () => {
  const root = writeFixtureMember("gate", GATE_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  for (const file of reader.sources) {
    reader.classes(file);
    reader.shapes(file);
  }
  const exported = reader.sources.map((file) => reader.exports(file));
  host.close();
  const codes = [...new Set(reader.errors.map((error) => `${error.code} ${error.subject}`))];

  it("refuses a model named after a kind base", () => {
    expect(codes).toContain("kind_base_name_reserved Policy");
    expect(codes.filter((code) => code.startsWith("kind_base_name_reserved"))).toHaveLength(1);
  });

  it("refuses a resource typed against another stem's model, and only that one", () => {
    expect(codes).toContain("partner_mismatch OrderResource");
    expect(codes).not.toContain("partner_mismatch CustomerResource");
  });

  it("refuses a @Secret whose name is not a SCREAMING_SNAKE literal", () => {
    expect(codes.filter((code) => code.startsWith("secret_name_missing")).sort()).toEqual([
      "secret_name_missing VaultOptions.computed",
      "secret_name_missing VaultOptions.lower",
    ]);
  });

  it("refuses a hand-written port key brand that is not the derived key (STA-1810)", () => {
    expect(codes.filter((code) => code.startsWith("port_key_mismatch"))).toEqual([
      "port_key_mismatch WrongKey",
    ]);
    const error = reader.errors.find((candidate) => candidate.code === "port_key_mismatch");
    expect(error?.file).toBe("src/contracts/ports/wrong-key.port.ts");
    expect(error?.message).toContain('"gate-way.WrongKey"');
    expect(error?.message).toContain('"gate.WrongKey"');
  });

  it("lists each file's exported classes, kind or not", () => {
    expect(
      exported.find((file) => file.file === "src/core/services/plain.service.ts")?.classes,
    ).toEqual(["PlainService"]);
  });
});

/** A model whose field carries a product data class, with stand-ins for `DataClass`, `Classify` and `Searchable`. */
const DATA_CLASS_SOURCES: Readonly<Record<string, string>> = {
  ...MODEL_STAND_IN,
  "node_modules/@stackra/model/index.d.ts": [
    MODEL_STAND_IN["node_modules/@stackra/model/index.d.ts"] ?? "",
    "export type DecoratorFunction = (target: object, key?: string) => void;",
    'export declare const AiAudience: { readonly Never: "never"; readonly Allowed: "allowed" };',
    "export declare function DataClass(options: { readonly key: string; readonly ai: string }): abstract new () => object;",
    "export declare function Classify(dataClass: abstract new () => object): DecoratorFunction;",
    "export declare function Searchable(options: { readonly text: readonly string[] }): DecoratorFunction;",
    "",
  ].join("\n"),
  "src/node/models/clinical-note.data-class.ts": [
    'import { AiAudience, DataClass } from "@stackra/model";',
    "",
    'export class ClinicalNoteDataClass extends DataClass({ key: "clinical_note", ai: AiAudience.Never }) {}',
    "",
  ].join("\n"),
  "src/node/models/case-note.model.ts": [
    'import { Classify, HasPublicId, Model, Searchable } from "@stackra/model";',
    'import { ClinicalNoteDataClass } from "#node/models/clinical-note.data-class";',
    "",
    '@Searchable({ text: ["body"] })',
    'export class CaseNote extends Model.with(HasPublicId("csn")) {',
    "  @Classify(ClinicalNoteDataClass)",
    "  body!: string;",
    "}",
    "",
  ].join("\n"),
  "node_modules/@stackra/contracts/package.json": JSON.stringify({
    name: "@stackra/contracts",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/contracts/index.d.ts":
    'export declare const DataClassification: { readonly Financial: "financial" };\n',
  "src/node/actions/add-case-note.action.ts": [
    'import { Action } from "@stackra/actions";',
    'import { ClinicalNoteDataClass } from "#node/models/clinical-note.data-class";',
    "",
    "export class AddCaseNoteAction extends Action({",
    '  key: "case_note.add",',
    "  dataClass: ClinicalNoteDataClass,",
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
  "src/node/actions/refund-payment.action.ts": [
    'import { Action } from "@stackra/actions";',
    'import { DataClassification } from "@stackra/contracts";',
    "",
    "export class RefundPaymentAction extends Action({",
    '  key: "payment.refund",',
    "  dataClass: DataClassification.Financial,",
    "}) {",
    "  async handle(): Promise<void> {}",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on data classes", async () => {
  const root = writeFixtureMember("data-classes", DATA_CLASS_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it("carries the data class's constant effects on a @Classify facet (STA-1251)", () => {
    const facet = classes
      .find((declared) => declared.name === "CaseNote")
      ?.facets.find((candidate) => candidate.name === "Classify");
    expect(facet?.member).toBe("body");
    expect(facet?.options).toMatchObject({
      $class: "ClinicalNoteDataClass",
      dataClass: { key: "clinical_note", ai: "never" },
    });
  });

  it("reads an action's `dataClass` as its key: a product class's, or a built-in code (STA-2594)", () => {
    const [note, refund] = ["AddCaseNoteAction", "RefundPaymentAction"].map(
      (name) => classes.find((declared) => declared.name === name)?.options["dataClass"],
    );
    expect(note).toBe("clinical_note");
    expect(refund).toBe("financial");
  });
});

/**
 * A model whose fields carry @stackra/model's built-in classes (one through an alias) and a same-named class of another
 * package, which is a product class gen cannot read (ADR 0540 decision 7: built-in classes are recognised by package).
 */
const BUILT_IN_CLASS_SOURCES: Readonly<Record<string, string>> = {
  ...DATA_CLASS_SOURCES,
  "node_modules/@stackra/model/index.d.ts": [
    DATA_CLASS_SOURCES["node_modules/@stackra/model/index.d.ts"] ?? "",
    "declare const CredentialDataClass_base: abstract new () => object;",
    "export declare class CredentialDataClass extends CredentialDataClass_base {}",
    "declare const PrivilegedDataClass_base: abstract new () => object;",
    "export declare class PrivilegedDataClass extends PrivilegedDataClass_base {}",
    "",
  ].join("\n"),
  "node_modules/@acme/lookalike/package.json": JSON.stringify({
    name: "@acme/lookalike",
    types: "./index.d.ts",
  }),
  "node_modules/@acme/lookalike/index.d.ts": [
    "declare const CredentialDataClass_base: abstract new () => object;",
    "export declare class CredentialDataClass extends CredentialDataClass_base {}",
    "",
  ].join("\n"),
  "src/node/models/connection.model.ts": [
    'import { Classify, CredentialDataClass as Secret, HasPublicId, Model, PrivilegedDataClass } from "@stackra/model";',
    'import { CredentialDataClass as Lookalike } from "@acme/lookalike";',
    "",
    'export class Connection extends Model.with(HasPublicId("con")) {',
    "  @Classify(Secret)",
    "  accessToken!: string;",
    "",
    "  @Classify(PrivilegedDataClass)",
    "  advice!: string;",
    "",
    "  @Classify(Lookalike)",
    "  note!: string;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on built-in data classes", async () => {
  const root = writeFixtureMember("built-in-data-classes", BUILT_IN_CLASS_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const facetOf = (member: string) =>
    classes
      .find((declared) => declared.name === "Connection")
      ?.facets.find((candidate) => candidate.name === "Classify" && candidate.member === member);

  it("takes a @stackra/model built-in class's effects from the contracts table, through an alias", () => {
    expect(facetOf("accessToken")?.options).toMatchObject({
      dataClass: BUILT_IN_DATA_CLASSES.CredentialDataClass,
    });
    expect(facetOf("advice")?.options).toMatchObject({
      dataClass: BUILT_IN_DATA_CLASSES.PrivilegedDataClass,
    });
  });

  it("never takes a built-in's effects for a same-named class of another package", () => {
    expect(facetOf("note")).toBeDefined();
    expect(facetOf("note")?.options).not.toHaveProperty("dataClass");
  });
});

/** A model and its `PersonalData` declarations, one listing its fields and one leaving them to the classes (ADR 0540). */
const PERSONAL_DATA_SOURCES: Readonly<Record<string, string>> = {
  ...MODEL_STAND_IN,
  "node_modules/@stackra/privacy/package.json": JSON.stringify({
    name: "@stackra/privacy",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/privacy/index.d.ts": [
    'export declare const ErasureMethod: { readonly Shred: "shred"; readonly Delete: "delete"; readonly Anonymise: "anonymise" };',
    "export type ErasureMethod = (typeof ErasureMethod)[keyof typeof ErasureMethod];",
    'export interface PersonalData { readonly "~kind": "personal_data" }',
    "export declare const PersonalData: (options: { readonly model: () => unknown; readonly subject: string; readonly fields?: Readonly<Record<string, ErasureMethod>> }) => new () => PersonalData;",
    "",
  ].join("\n"),
  "src/modules/crm/models/customer.model.ts": [
    'import { HasPublicId, Model } from "@stackra/model";',
    "",
    'export class Customer extends Model.with(HasPublicId("cus")) {',
    "  userId!: string;",
    "  email!: string | null;",
    "}",
    "",
  ].join("\n"),
  "src/modules/crm/privacy/customer.personal-data.ts": [
    'import { ErasureMethod, PersonalData } from "@stackra/privacy";',
    'import { Customer } from "#modules/crm/models/customer.model";',
    "",
    "export class CustomerPersonalData extends PersonalData({",
    "  model: () => Customer,",
    '  subject: "userId",',
    "  fields: { email: ErasureMethod.Anonymise },",
    "}) {}",
    "",
  ].join("\n"),
  "src/modules/crm/privacy/lead.personal-data.ts": [
    'import { PersonalData } from "@stackra/privacy";',
    'import { Customer } from "#modules/crm/models/customer.model";',
    "",
    'export class LeadPersonalData extends PersonalData({ model: () => Customer, subject: "userId" }) {}',
    "",
  ].join("\n"),
};

describe("createSourceReader on personal-data declarations", async () => {
  const root = writeFixtureMember("personal-data", PERSONAL_DATA_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it("reads a PersonalData class as the personal_data kind, with its model, subject and constant fields", () => {
    const declared = classes.find((candidate) => candidate.name === "CustomerPersonalData");
    expect(declared?.kind).toBe("personal_data");
    expect(declared?.options).toMatchObject({
      model: { $class: "Customer" },
      subject: "userId",
      fields: { email: "anonymise" },
    });
  });

  it("reads a declaration without fields with none, so the checks derive them", () => {
    const declared = classes.find((candidate) => candidate.name === "LeadPersonalData");
    expect(declared?.kind).toBe("personal_data");
    expect(declared?.options).not.toHaveProperty("fields");
  });
});

/** A shell slot, a fill of it and a fill gen cannot read (ADR 0438), over a stand-in @stackra/panel. */
const SLOT_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/panel/package.json": JSON.stringify({
    name: "@stackra/panel",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/panel/index.d.ts": [
    'export interface Slot<P extends object = object> { readonly key: string; readonly surface: string; readonly cardinality: "one" | "many"; readonly props?: P }',
    'export declare function defineSlot<P extends object>(options: { readonly key: string; readonly surface: string; readonly cardinality?: "one" | "many" }): Slot<P>;',
    "export declare function fillSlot<P extends object>(slot: Slot<P>, component: (props: P) => unknown, options: { readonly surface: string }): { readonly slot: Slot<P> };",
    "",
  ].join("\n"),
  "src/core/types/brand-panel-props.type.ts":
    "export interface BrandPanelProps { readonly brand: string; readonly tagline?: string }\n",
  "src/core/slots/brand-panel.slot.ts": [
    'import { defineSlot } from "@stackra/panel";',
    'import type { BrandPanelProps } from "#core/types/brand-panel-props.type";',
    'export const BrandPanel = defineSlot<BrandPanelProps>({ key: "auth.sign_in.brand_panel", surface: "console" });',
    "",
  ].join("\n"),
  "src/core/fills/bistro-brand.fill.ts": [
    'import { fillSlot } from "@stackra/panel";',
    'import { BrandPanel } from "#core/slots/brand-panel.slot";',
    'export const BistroBrand = fillSlot(BrandPanel, (props) => props.brand, { surface: "console" });',
    "",
  ].join("\n"),
  "src/core/fills/loose.fill.ts": [
    'import { fillSlot } from "@stackra/panel";',
    'import { BrandPanel } from "#core/slots/brand-panel.slot";',
    'const surface = String("console");',
    "export const Loose = fillSlot(BrandPanel, () => null, { surface });",
    "",
  ].join("\n"),
};

describe("createSourceReader on shell slots and fills", async () => {
  const root = writeFixtureMember("console-ui", SLOT_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const slots = reader.sources.flatMap((file) => reader.slots(file));
  const fills = reader.sources.flatMap((file) => reader.fills(file));
  host.close();

  it("reads a defineSlot's options, import path and props record", () => {
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({
      name: "BrandPanel",
      file: "src/core/slots/brand-panel.slot.ts",
      importPath: "#core/slots/brand-panel.slot",
      key: "auth.sign_in.brand_panel",
      surface: "console",
      cardinality: "one",
    });
    expect(Object.keys(slots[0]?.props ?? {})).toEqual(["brand", "tagline?"]);
    expect(slots[0]?.props["brand"]).toBe("string");
  });

  it("reads a fill's slot by its import, its surface and the slot's props", () => {
    expect(fills.map((fill) => fill.name)).toEqual(["BistroBrand"]);
    expect(fills[0]).toMatchObject({
      file: "src/core/fills/bistro-brand.fill.ts",
      slot: { name: "BrandPanel", from: "#core/slots/brand-panel.slot" },
      surface: "console",
    });
    expect(fills[0]?.props).toEqual(slots[0]?.props);
  });

  it("refuses a fill whose surface is not a constant", () => {
    expect(
      reader.errors
        .filter((error) => error.code === "slot_options_not_constant")
        .map((error) => error.subject),
    ).toEqual(["Loose"]);
  });
});

/** A form over consumed shapes, a `Settings.pick` schema and a default naming a renamed enum case (STA-1363). */
const REMOTE_SOURCES: Readonly<Record<string, string>> = {
  // `#stackra/*` resolves to `.stackra/gen/*`, as in a real member's imports map.
  "package.json": JSON.stringify({
    name: "@fixture/console",
    version: "1.0.0",
    type: "module",
    dependencies: {
      "@stackra/clients": "workspace:*",
      "@stackra/contracts": "workspace:*",
      "@stackra/validation": "workspace:*",
    },
    imports: {
      "#core/*": ["./src/core/*.ts"],
      "#contracts/*": ["./src/contracts/*.ts"],
      "#stackra/*": ["./.stackra/gen/*.ts"],
    },
  }),
  "node_modules/@stackra/clients/package.json": JSON.stringify({
    name: "@stackra/clients",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/clients/index.d.ts":
    "export declare function remoteShape<S>(name: string, schema: S): abstract new () => { readonly lines: readonly string[]; readonly note: string };\n",
  ".stackra/gen/clients/commerce.ts": [
    'import { remoteShape } from "@stackra/clients";',
    "const CreateOrderInput$ = {};",
    "const RequestedLine$ = {};",
    'export class CreateOrderInput extends remoteShape("orders.CreateOrderInput", CreateOrderInput$) {}',
    'export class RequestedLine extends remoteShape("orders.RequestedLine", RequestedLine$) {}',
    "",
  ].join("\n"),
  "src/core/schemas/quick-order-form.schema.ts": [
    'import { Int, PickType } from "@stackra/validation";',
    'import { CreateOrderInput } from "#stackra/clients/commerce";',
    'export class QuickOrderForm extends PickType(CreateOrderInput, ["lines"]) {',
    "  @Int({ min: 0 })",
    "  redeemPoints = 0;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/create-order-form.schema.ts": [
    'import { RequestedLine } from "#stackra/clients/commerce";',
    "export class CreateOrderForm extends RequestedLine {",
    "  express!: boolean;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/scope-settings.schema.ts": [
    'import { Settings } from "#stackra/settings";',
    "export class ScopeSettings extends Settings.pick([Settings.orders.customersMayCancel]) {}",
    "",
  ].join("\n"),
  "src/contracts/enums/query-scope.enum.ts": [
    'import { Enum } from "@stackra/contracts";',
    'export const QueryScope = Enum.of({ Scope: "scope", Global: "global" });',
    "export type QueryScope = Enum.Value<typeof QueryScope>;",
    "",
  ].join("\n"),
  "src/core/schemas/scoped-query.schema.ts": [
    'import { Schema } from "@stackra/validation";',
    'import { QueryScope } from "#contracts/enums/query-scope.enum";',
    "export class ScopedQuery extends Schema {",
    "  scope: QueryScope = QueryScope.ActiveScope;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on remote shapes, Settings.pick and renamed enum cases (STA-1363)", async () => {
  const root = writeFixtureMember("console", REMOTE_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();

  it("reads a PickType of a remote shape as a remote base with its derivation", () => {
    const form = shapes.find((shape) => shape.name === "QuickOrderForm");
    expect(form?.kind).toBe("schema");
    expect(form?.base).toEqual({
      kind: "remote",
      name: "CreateOrderInput",
      from: "#stackra/clients/commerce",
      derive: { helper: "PickType", keys: ["lines"] },
    });
    expect(form?.fields.map((field) => field.name)).toEqual(["redeemPoints"]);
  });

  it("reads a form that extends a remote shape as a remote base with its own fields", () => {
    const form = shapes.find((shape) => shape.name === "CreateOrderForm");
    expect(form?.base).toEqual({
      kind: "remote",
      name: "RequestedLine",
      from: "#stackra/clients/commerce",
    });
    expect(form?.fields.map((field) => field.name)).toEqual(["express"]);
  });

  it("reads Settings.pick of #stackra/settings as a schema kind; a key no own settings class declares is refused", () => {
    expect(classes.find((declared) => declared.name === "ScopeSettings")?.kind).toBe("schema");
    expect(shapes.some((shape) => shape.name === "ScopeSettings")).toBe(false);
    // stackra-209: `orders` is no module of this member, so its key does not resolve.
    expect(reader.errors.map((error) => `${error.code} ${error.subject}`)).toContain(
      "settings_key_unresolved ScopeSettings",
    );
  });

  it("reports a missing enum case as unresolved, not as a non-constant default", () => {
    const codes = reader.errors.map((error) => `${error.code} ${error.subject}`);
    expect(codes).toContain("shape_default_member_unresolved ScopedQuery.scope");
    expect(codes).not.toContain("shape_default_not_constant ScopedQuery.scope");
  });

  it("registers every class in a kind file, so none is an unregistered base", () => {
    expect(classes.map((declared) => declared.name).sort()).toEqual([
      "CreateOrderForm",
      "QuickOrderForm",
      "ScopeSettings",
      "ScopedQuery",
    ]);
  });
});

/** Settings classes with a section, and `Settings.pick` forms over their keys (stackra-209). */
const SETTINGS_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/settings/package.json": JSON.stringify({
    name: "@stackra/settings",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/settings/index.d.ts": [
    "export declare function Settings(options: { readonly scopes: readonly string[] }): abstract new () => object;",
    // The real signature: `Setting` returns `FieldDecorator<unknown>`, not `DecoratorFunction`.
    "export type FieldDecorator<T> = (target: object, property: string) => void;",
    "export declare function Setting(options?: { readonly [option: string]: unknown }): FieldDecorator<unknown>;",
    "",
  ].join("\n"),
  "src/core/orders.settings.ts": [
    'import { Int } from "@stackra/validation";',
    'import { Setting, Settings } from "@stackra/settings";',
    'import type { CancellationSection } from "#core/schemas/cancellation-section.schema";',
    'export class OrdersSettings extends Settings({ scopes: ["platform", "product"] }) {',
    "  @Setting({ client: true })",
    "  customersMayCancel = true;",
    "  @Int({ min: 1, max: 50 })",
    "  maxOpenOrders = 5;",
    '  @Setting({ scopes: ["platform"], lockable: true, approval: true })',
    "  refundCeilingMinor = 0;",
    "  cancellation!: CancellationSection;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/cancellation-section.schema.ts": [
    'import { Int, Schema } from "@stackra/validation";',
    "export class CancellationSection extends Schema {",
    "  @Int({ min: 0 })",
    "  windowDays = 14;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/order-policy-form.schema.ts": [
    'import { Settings } from "#stackra/settings";',
    "export class OrderPolicyForm extends Settings.pick([",
    "  Settings.orders.customersMayCancel,",
    "  Settings.orders.windowDays,",
    "]) {}",
    "",
  ].join("\n"),
  "src/core/shipping-rules.settings.ts": [
    'import { Int } from "@stackra/validation";',
    'import { Settings } from "@stackra/settings";',
    'export class ShippingRulesSettings extends Settings({ scopes: ["platform"] }) {',
    "  @Int({ min: 0 })",
    "  flatRate = 3;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/shipping-form.schema.ts": [
    'import { Settings } from "#stackra/settings";',
    "export class ShippingForm extends Settings.pick([Settings.shipping_rules.flatRate]) {}",
    "",
  ].join("\n"),
  "src/core/schemas/bad-policy-form.schema.ts": [
    'import { Settings } from "#stackra/settings";',
    "export class BadPolicyForm extends Settings.pick([Settings.orders.unknownKey]) {}",
    "",
  ].join("\n"),
};

describe("createSourceReader on Settings.pick over the member's own settings (stackra-209)", async () => {
  const root = writeFixtureMember("orders", SETTINGS_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();

  it("reads a settings class as a settings shape with its section field and @Setting facet", () => {
    const settings = shapes.find((shape) => shape.name === "OrdersSettings");
    expect(settings?.kind).toBe("settings");
    expect(settings?.fields.map((field) => field.name)).toEqual([
      "customersMayCancel",
      "maxOpenOrders",
      "refundCeilingMinor",
      "cancellation",
    ]);
    expect(settings?.fields.find((field) => field.name === "cancellation")?.type).toEqual({
      kind: "schema",
      name: "CancellationSection",
      module: "orders",
    });
    expect(classes.find((declared) => declared.name === "OrdersSettings")?.facets).toContainEqual(
      expect.objectContaining({
        name: "Setting",
        member: "customersMayCancel",
        options: { client: true },
      }),
    );
  });

  it("reads @Setting's field scopes, lock and approval, so gen enforces them (Setting returns FieldDecorator)", () => {
    expect(classes.find((declared) => declared.name === "OrdersSettings")?.facets).toContainEqual(
      expect.objectContaining({
        name: "Setting",
        target: "field",
        member: "refundCeilingMinor",
        options: { scopes: ["platform"], lockable: true, approval: true },
      }),
    );
  });

  it("compiles a Settings.pick class over the picked keys, a section's key included", () => {
    const form = shapes.find((shape) => shape.name === "OrderPolicyForm");
    expect(form?.kind).toBe("schema");
    expect(form?.base).toBeUndefined();
    expect(
      form?.fields.map((field) => [field.name, field.type.kind, field.default?.value]),
    ).toEqual([
      ["customersMayCancel", "boolean", true],
      ["windowDays", "number", 14],
    ]);
    expect(form?.fields[1]?.rules).toEqual([{ name: "Int", options: { min: 0 } }]);
  });

  it("resolves a picked key by the group the class name derives, not the module key", () => {
    const form = shapes.find((shape) => shape.name === "ShippingForm");
    expect(form?.fields.map((field) => [field.name, field.default?.value])).toEqual([
      ["flatRate", 3],
    ]);
    expect(reader.errors.map((error) => error.subject)).not.toContain("ShippingForm");
  });

  it("refuses a picked key no own settings class declares, and compiles no shape for it", () => {
    const codes = reader.errors.map((error) => `${error.code} ${error.subject}`);
    expect(codes).toContain("settings_key_unresolved BadPolicyForm");
    expect(codes).not.toContain("settings_key_unresolved OrderPolicyForm");
    expect(shapes.some((shape) => shape.name === "BadPolicyForm")).toBe(false);
  });
});

/** A port of this member and a driver that extends it directly, as `@stackra/contracts` writes them (STA-1365 item 4). */
const PORT_DRIVER_SOURCES: Readonly<Record<string, string>> = {
  "src/contracts/ports/signer.port.ts": [
    'import { Port } from "@stackra/contracts";',
    "export abstract class Signer extends Port {",
    "  abstract sign(data: string): Promise<string>;",
    "}",
    "",
  ].join("\n"),
  "src/core/drivers/memory-signer.driver.ts": [
    'import { Signer } from "#contracts/ports/signer.port";',
    "export class MemorySignerDriver extends Signer {",
    "  constructor(private readonly keyId: string) {",
    "    super();",
    "  }",
    "  async sign(data: string): Promise<string> {",
    "    return this.keyId + data;",
    "  }",
    "}",
    "",
  ].join("\n"),
};

/** The forms the `base-matches-suffix` lint accepts and gen used to refuse, each beside its refused twin (STA-1365). */
const LINT_SOURCES: Readonly<Record<string, string>> = {
  ...PORT_DRIVER_SOURCES,
  "node_modules/@stackra/i18n/package.json": JSON.stringify({
    name: "@stackra/i18n",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/i18n/index.d.ts":
    'export type I18nKey = string & { readonly "~brand": "i18n.I18nKey" };\n',
  // Item 1: `extends Error` in an `.error.ts` file; a class of no kind there is still listed.
  "src/core/errors/config-invalid.error.ts": "export class ConfigInvalidError extends Error {}\n",
  "src/core/errors/stray.error.ts": "export class StrayThing extends Map<string, string> {}\n",
  // Item 2: a testing-entry harness and a class under the lint's own disable line; without a reason, it is listed.
  "src/testing/services/harness.service.ts": "export class HarnessService {}\n",
  "src/core/services/pipeline.service.ts": [
    "/** Built per resolver. */",
    "// oxlint-disable-next-line stackra/base-matches-suffix -- reason: built per resolver, never a container service",
    "export class PipelineService {}",
    "",
  ].join("\n"),
  "src/core/services/unexplained.service.ts": [
    "// oxlint-disable-next-line stackra/base-matches-suffix",
    "export class UnexplainedService {}",
    "",
  ].join("\n"),
  "src/core/services/loose.service.ts": "export class LooseService {}\n",
  // Item 3: an abstract kind base over Event is not a user event; a concrete one still is.
  "src/node/events/kind-base.event.ts": [
    'import { Event } from "@stackra/events";',
    "export abstract class KindBaseEvent extends Event {}",
    "",
  ].join("\n"),
  "src/node/events/stray.event.ts": [
    'import { Event } from "@stackra/events";',
    "export class StrayEvent extends Event {}",
    "",
  ].join("\n"),
  // Item 5: an abstract base's protected constructor is never read; a subclass takes the nearest constructor.
  "src/core/services/clock.service.ts": [
    'import { Service } from "@stackra/container";',
    "export class ClockService extends Service {}",
    "",
  ].join("\n"),
  "src/core/services/area.service.ts": [
    'import { Service } from "@stackra/container";',
    "export abstract class AreaService extends Service {",
    "  protected constructor(readonly backends: Readonly<Record<string, string>>) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/services/web-area.service.ts": [
    'import { AreaService } from "#core/services/area.service";',
    "export class WebAreaService extends AreaService {",
    "  constructor() {",
    "    super({});",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/services/concrete-area.service.ts": [
    'import { Service } from "@stackra/container";',
    "export class ConcreteAreaService extends Service {",
    "  constructor(readonly backends: Readonly<Record<string, string>>) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/services/base-timer.service.ts": [
    'import { Service } from "@stackra/container";',
    'import { ClockService } from "#core/services/clock.service";',
    "export class BaseTimerService extends Service {",
    "  constructor(readonly clock: ClockService) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/services/timer.service.ts": [
    'import { BaseTimerService } from "#core/services/base-timer.service";',
    "export class TimerService extends BaseTimerService {}",
    "",
  ].join("\n"),
  // Item 7: `I18nKey` of a @stackra package is a string brand; a local brand is still unknown.
  "src/core/schemas/labelled.schema.ts": [
    'import type { I18nKey } from "@stackra/i18n";',
    'import { Schema } from "@stackra/validation";',
    'type LocalKey = string & { readonly "~brand": "local" };',
    "export class Labelled extends Schema {",
    "  label!: I18nKey;",
    "  local!: LocalKey;",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on the forms the base-matches-suffix lint accepts (STA-1365)", async () => {
  const root = writeFixtureMember("lint", LINT_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const exported = reader.sources.map((file) => reader.exports(file));
  host.close();
  const codes = [...new Set(reader.errors.map((error) => `${error.code} ${error.subject}`))];
  const listed = (file: string) => exported.find((found) => found.file === file)?.classes;

  it("leaves `extends Error` in an .error.ts file out of the checked classes, and keeps any other base", () => {
    expect(listed("src/core/errors/config-invalid.error.ts")).toBeUndefined();
    expect(listed("src/core/errors/stray.error.ts")).toEqual(["StrayThing"]);
  });

  it("leaves out a testing harness and a class under the lint's disable line with a reason", () => {
    expect(listed("src/testing/services/harness.service.ts")).toBeUndefined();
    expect(listed("src/core/services/pipeline.service.ts")).toBeUndefined();
    expect(listed("src/core/services/unexplained.service.ts")).toEqual(["UnexplainedService"]);
    expect(listed("src/core/services/loose.service.ts")).toEqual(["LooseService"]);
  });

  it("never refuses an abstract kind base as an event, and still refuses a concrete one", () => {
    expect(codes).not.toContain("event_base_abstract KindBaseEvent");
    expect(codes).toContain("event_base_abstract StrayEvent");
  });

  it("reads no constructor of an abstract base, and the nearest one of a subclass", () => {
    expect(codes).not.toContain("token_not_a_class AreaService.constructor");
    expect(codes).toContain("token_not_a_class ConcreteAreaService.constructor");
    expect(classes.find((declared) => declared.name === "WebAreaService")?.deps).toEqual([]);
    expect(classes.find((declared) => declared.name === "AreaService")?.abstract).toBe(true);
    expect(
      classes.find((declared) => declared.name === "WebAreaService")?.abstract,
    ).toBeUndefined();
    expect(classes.find((declared) => declared.name === "TimerService")?.deps).toEqual([
      { class: { name: "ClockService", from: "#core/services/clock.service" } },
    ]);
  });

  it("refuses a driver that extends its port outside a package below the container", () => {
    expect(codes).toContain("token_not_a_class MemorySignerDriver.constructor");
  });

  it("reads I18nKey as the i18n_key brand, and a local brand as unknown", () => {
    const labelled = shapes.find((shape) => shape.name === "Labelled");
    expect(labelled?.fields.find((field) => field.name === "label")?.type).toEqual({
      kind: "brand",
      brand: "i18n_key",
    });
    expect(codes).toContain("shape_unknown_type Labelled.local");
  });
});

describe("createSourceReader on a driver of @stackra/contracts (STA-1365)", async () => {
  const root = writeFixtureMember("contracts", {
    ...PORT_DRIVER_SOURCES,
    "package.json": JSON.stringify({
      name: "@stackra/contracts",
      version: "1.0.0",
      type: "module",
      imports: {
        "#contracts/*": ["./src/contracts/*.ts"],
        "#core/*": ["./src/core/*.ts"],
      },
    }),
  });
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it("reads the driver as its port's kind with no constructor tokens and no refusal", () => {
    const driver = classes.find((declared) => declared.name === "MemorySignerDriver");
    expect(driver?.kind).toBe("port");
    expect(driver?.deps).toEqual([]);
    expect(reader.errors.map((error) => error.code)).not.toContain("token_not_a_class");
  });
});

describe("createSourceReader on a defaulted constructor parameter (STA-1536)", async () => {
  const root = writeFixtureMember("defaulted", {
    "src/core/services/clock.service.ts": [
      'import { Service } from "@stackra/container";',
      "export class ClockService extends Service {}",
      "",
    ].join("\n"),
    "src/core/services/typed-default.service.ts": [
      'import { Service } from "@stackra/container";',
      'import { ClockService } from "#core/services/clock.service";',
      "export class TypedDefaultService extends Service {",
      "  constructor(readonly clock: ClockService = new ClockService()) {",
      "    super();",
      "  }",
      "}",
      "",
    ].join("\n"),
    "src/core/services/inferred-default.service.ts": [
      'import { Service } from "@stackra/container";',
      'import { ClockService } from "#core/services/clock.service";',
      "export class InferredDefaultService extends Service {",
      "  constructor(readonly clock = new ClockService()) {",
      "    super();",
      "  }",
      "}",
      "",
    ].join("\n"),
  });
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it("injects a typed defaulted parameter's class, so the container passes the bound one", () => {
    expect(classes.find((declared) => declared.name === "TypedDefaultService")?.deps).toEqual([
      { class: { name: "ClockService", from: "#core/services/clock.service" } },
    ]);
  });

  it("refuses a defaulted parameter whose type is only inferred", () => {
    expect(reader.errors.map((error) => `${error.code} ${error.subject}`)).toContain(
      "token_not_a_class InferredDefaultService.constructor",
    );
  });
});

/** A shipped Config base whose `_base` tsc wrote as an import type, as in a built `.d.mts` (STA-1738). */
const IMPORT_TYPE_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/flags-fixture/package.json": JSON.stringify({
    name: "@stackra/flags-fixture",
    types: "./index.d.mts",
  }),
  "node_modules/@stackra/flags-fixture/index.d.mts": [
    'declare const FlagsConfig_base: import("@stackra/config").ConfigClass<{ enabled: boolean }>;',
    "export declare class FlagsConfig extends FlagsConfig_base {}",
    "",
  ].join("\n"),
  "src/config/till.config.ts": [
    'import { FlagsConfig } from "@stackra/flags-fixture";',
    "",
    "export class TillConfig extends FlagsConfig {}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a .d.mts base typed by an import type (STA-1738)", async () => {
  const root = writeFixtureMember("till", IMPORT_TYPE_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();

  it('reads the kind from `import("@stackra/config").ConfigClass`', () => {
    expect(classes.find((declared) => declared.name === "TillConfig")?.kind).toBe("config");
  });
});

/**
 * A built package config, its options class named only by the `.d.mts` `ConfigClass<NotifyOptions, …>`, overridden by
 * the member with literal unions: the same union, a narrowed one, a number union, a narrowed `string`, a widening one,
 * a new field and a union with a non-literal member (STA-3603, the support module port of tanel-hq/tanel#5).
 */
const NARROWING_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/notify-fixture/package.json": JSON.stringify({
    name: "@stackra/notify-fixture",
    types: "./index.d.mts",
  }),
  "node_modules/@stackra/notify-fixture/index.d.mts": [
    'import { Schema } from "@stackra/validation";',
    "declare class NotifyOptions extends Schema {",
    '  target: "messages" | "delivery";',
    '  mode: "a" | "b" | "c";',
    "  level: 1 | 2 | 3;",
    '  wide: "a" | "b";',
    "  driver: string;",
    "}",
    'declare const NotifyConfig_base: import("@stackra/config").ConfigClass<NotifyOptions, Record<never, never>>;',
    "export declare class NotifyConfig extends NotifyConfig_base {}",
    "export { NotifyOptions };",
    "",
  ].join("\n"),
  "src/config/notify.config.ts": [
    'import { NotifyConfig as BaseNotifyConfig } from "@stackra/notify-fixture";',
    "",
    "export class NotifyConfig extends BaseNotifyConfig {",
    '  override target: "messages" | "delivery" = "delivery";',
    '  override mode: "a" | "b" = "b";',
    "  override level: 1 | 2 = 2;",
    '  override driver: "memory" = "memory";',
    '  override wide: "a" | "z" = "a";',
    '  added: "x" | "y" = "x";',
    '  mixed: "x" | Date = "x";',
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on a config override that narrows a package's literal union (STA-3603)", async () => {
  const root = writeFixtureMember("notify", NARROWING_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  host.close();
  const field = (name: string) =>
    shapes
      .find((candidate) => candidate.name === "NotifyConfig")
      ?.fields.find((candidate) => candidate.name === name);
  const codes = reader.errors.map((error) => `${error.code} ${error.subject}`);

  it("accepts the package's own union, keeping the package's schema", () => {
    expect(codes).not.toContain("shape_unknown_type NotifyConfig.target");
    expect(field("target")?.type).toEqual({
      kind: "enum",
      name: '"messages" | "delivery"',
      values: ["messages", "delivery"],
    });
    expect(field("target")?.default?.value).toBe("delivery");
    expect(field("target")).not.toHaveProperty("narrowed");
  });

  it("reads a narrowing override as its own enum or literal union, marked narrowed", () => {
    expect(field("mode")).toMatchObject({
      type: { kind: "enum", values: ["a", "b"] },
      narrowed: true,
      default: { value: "b" },
    });
    expect(field("level")).toMatchObject({
      type: { kind: "hatch", source: "z.union([z.literal(1), z.literal(2)])" },
      narrowed: true,
    });
    expect(field("driver")).toMatchObject({
      type: { kind: "enum", values: ["memory"] },
      narrowed: true,
    });
  });

  it("refuses a widening override with the values the package admits", () => {
    const widens = reader.errors.find((error) => error.subject === "NotifyConfig.wide");
    expect(widens?.code).toBe("shape_override_widens");
    expect(widens?.message).toContain('`"z"`');
    expect(widens?.fix).toContain('"a" | "b"');
    expect(field("wide")).not.toHaveProperty("narrowed");
  });

  it("reads a new literal-union field, and refuses a union with a non-literal member", () => {
    expect(field("added")).toMatchObject({
      type: { kind: "enum", values: ["x", "y"] },
      narrowed: true,
    });
    expect(
      reader.errors
        .filter((error) => error.code === "shape_unknown_type")
        .map((error) => error.subject),
    ).toEqual(["NotifyConfig.mixed"]);
  });
});

/** `@Deprecated` on a schema and its field, and traits deprecated through `createTrait`'s option (STA-2836). */
const DEPRECATION_SOURCES: Readonly<Record<string, string>> = {
  ...MODEL_STAND_IN,
  "node_modules/@stackra/model/index.d.ts": [
    MODEL_STAND_IN["node_modules/@stackra/model/index.d.ts"] ?? "",
    "export declare function createTrait(name: string, apply: (base: unknown) => unknown, options?: Readonly<Record<string, unknown>>): Trait<object>;",
    "",
  ].join("\n"),
  "src/core/schemas/order-view.schema.ts": [
    'import { Deprecated, Schema } from "@stackra/validation";',
    "",
    '@Deprecated({ since: "0.34.0", sunset: "0.35.0", replacement: "OrderSummary" })',
    "export class OrderView extends Schema {",
    '  @Deprecated({ since: "2026-11-26", sunset: "2027-05-26", replacement: "total" })',
    "  amount = 0;",
    "",
    "  total = 0;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/short-window.schema.ts": [
    'import { Deprecated, Schema } from "@stackra/validation";',
    "",
    "export class ShortWindow extends Schema {",
    '  @Deprecated({ since: "0.34.0", sunset: "0.34.1" })',
    "  amount = 0;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/bad-form.schema.ts": [
    'import { Deprecated, Schema } from "@stackra/validation";',
    "",
    '@Deprecated({ since: "soon", sunset: "0.35.0" })',
    "export class BadForm extends Schema {",
    "  amount = 0;",
    "}",
    "",
  ].join("\n"),
  "src/core/schemas/computed.schema.ts": [
    'import { Deprecated, Schema } from "@stackra/validation";',
    "",
    'const SINCE: string = String("0.34.0");',
    "",
    "export class Computed extends Schema {",
    '  @Deprecated({ since: SINCE, sunset: "0.35.0" })',
    "  amount = 0;",
    "}",
    "",
  ].join("\n"),
  "src/node/traits/discontinued.trait.ts": [
    'import { createTrait } from "@stackra/model";',
    "",
    'export const Discontinued = createTrait("discontinued", (base) => base, {',
    '  deprecated: { since: "0.34.0", sunset: "0.35.0", replacement: "Archivable" },',
    "});",
    "",
  ].join("\n"),
  "src/node/traits/shiny.trait.ts": [
    'import { createTrait } from "@stackra/model";',
    "",
    'export const Shiny = createTrait("shiny", (base) => base, { colour: "gold" });',
    "",
  ].join("\n"),
  "src/node/traits/hasty.trait.ts": [
    'import { createTrait } from "@stackra/model";',
    "",
    'export const Hasty = createTrait("hasty", (base) => base, { deprecated: { since: "1.0.0", sunset: "1.1.0" } });',
    "",
  ].join("\n"),
};

describe("createSourceReader on deprecations (STA-2836)", async () => {
  const root = writeFixtureMember("deprecations", DEPRECATION_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  const shapes = reader.sources.flatMap((file) => reader.shapes(file));
  const traits = reader.sources.flatMap((file) => reader.deprecatedTraits(file));
  host.close();
  const field = (shape: string, name: string) =>
    shapes.find((candidate) => candidate.name === shape)?.fields.find((each) => each.name === name);

  it("reads @Deprecated on a class and on a field, and leaves an unmarked field alone", () => {
    expect(classes.find((declared) => declared.name === "OrderView")?.deprecated).toEqual({
      since: "0.34.0",
      sunset: "0.35.0",
      replacement: "OrderSummary",
    });
    expect(field("OrderView", "amount")?.deprecated).toEqual({
      since: "2026-11-26",
      sunset: "2027-05-26",
      replacement: "total",
    });
    expect(field("OrderView", "total")).not.toHaveProperty("deprecated");
  });

  it("never lists @Deprecated as a facet", () => {
    expect(classes.flatMap((declared) => declared.facets).map((facet) => facet.name)).not.toContain(
      "Deprecated",
    );
  });

  it("reads a trait's deprecated option, and skips a trait without one", () => {
    expect(traits).toEqual([
      {
        name: "Discontinued",
        code: "discontinued",
        module: "deprecations",
        file: "src/node/traits/discontinued.trait.ts",
        importPath: "#node/traits/discontinued.trait",
        line: 3,
        column: 14,
        deprecated: { since: "0.34.0", sunset: "0.35.0", replacement: "Archivable" },
      },
    ]);
  });

  it("refuses a sunset inside the window, a malformed deprecation and one that is not constant, with a fix", () => {
    const found = reader.errors
      .filter((error) => error.code.startsWith("deprecation_"))
      .map((error) => [error.code, error.subject, error.fix]);
    expect(found).toEqual(
      expect.arrayContaining([
        ["deprecation_window_short", "ShortWindow.amount", "move the sunset to 0.35.0 or later"],
        ["deprecation_window_short", "Hasty", "move the sunset to 2.0.0 or later"],
        [
          "deprecation_invalid",
          "BadForm",
          'write `{ since: "<the release that deprecates it>", sunset: "<the release that removes it>", replacement: "<what to use>" }`, both release versions or both dates',
        ],
        [
          "deprecation_not_constant",
          "Computed.amount",
          'write literals: `@Deprecated({ since: "0.34.0", sunset: "0.35.0", replacement: "<what to use>" })`',
        ],
      ]),
    );
    expect(field("ShortWindow", "amount")).not.toHaveProperty("deprecated");
    expect(classes.find((declared) => declared.name === "BadForm")).not.toHaveProperty(
      "deprecated",
    );
  });
});

/**
 * Notifications with their triggers and mail bodies (STA-3602): an own event, a consumed service's event by its
 * import, a parameter that is no event (a notification sent by hand), and a sibling `.mail.tsx` body.
 */
const NOTIFICATION_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/notifications/package.json": JSON.stringify({
    name: "@stackra/notifications",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/notifications/index.d.ts": [
    'export declare abstract class NotificationBase { readonly "~kind": "notification"; }',
    "export declare function Notification(options: { readonly category: string }): abstract new () => NotificationBase;",
    "",
  ].join("\n"),
  "src/core/events/order-paid.event.ts": [
    'import { IntegrationEvent } from "@stackra/events";',
    'export class OrderPaid extends IntegrationEvent({ name: "order.paid" }) {}',
    "",
  ].join("\n"),
  "src/core/notifications/order-receipt.notification.ts": [
    'import { Notification } from "@stackra/notifications";',
    'import { OrderPaid } from "#core/events/order-paid.event";',
    'export class OrderReceiptNotification extends Notification({ category: "transactional" }) {',
    "  recipients(event: OrderPaid): string[] {",
    "    return [];",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/notifications/order-receipt.mail.tsx": [
    "export class OrderReceiptMail {",
    "  render() {",
    "    return null;",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/notifications/shipped.notification.ts": [
    'import { Notification } from "@stackra/notifications";',
    'import type { OrderShipped } from "#stackra/clients/shipping";',
    'export class ShippedNotification extends Notification({ category: "activity" }) {',
    "  recipients(event: OrderShipped): string[] {",
    "    return [];",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/notifications/invite.notification.ts": [
    'import { Notification } from "@stackra/notifications";',
    'export class InviteNotification extends Notification({ category: "transactional" }) {',
    "  recipients(input: { readonly email: string }): string[] {",
    "    return [input.email];",
    "  }",
    "}",
    "",
  ].join("\n"),
};

describe("createSourceReader on notifications (STA-3602)", async () => {
  const root = writeFixtureMember("notices", NOTIFICATION_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  host.close();
  const notification = (name: string) => classes.find((declared) => declared.name === name);

  it("reads the trigger from the event class `recipients` takes, own or consumed", () => {
    expect(notification("OrderReceiptNotification")?.kind).toBe("notification");
    const own = notification("OrderReceiptNotification")?.handle?.event;
    expect(own?.name).toBe("OrderPaid");
    expect(own?.from).toContain("order-paid.event");
    expect(notification("ShippedNotification")?.handle).toEqual({
      event: { name: "OrderShipped", from: "#stackra/clients/shipping" },
    });
  });

  it("reads no trigger, and refuses nothing, for a notification sent by hand", () => {
    expect(notification("InviteNotification")).not.toHaveProperty("handle");
    expect(reader.errors.filter((error) => error.subject.startsWith("InviteNotification"))).toEqual(
      [],
    );
  });

  it("reads the sibling `.mail.tsx` body, and none where there is no body", () => {
    expect(notification("OrderReceiptNotification")?.mail).toEqual({
      name: "OrderReceiptMail",
      from: "#core/notifications/order-receipt.mail",
    });
    expect(notification("ShippedNotification")).not.toHaveProperty("mail");
  });
});

/** A package exporting a class under another name than its declaration's, and an authored driver stand-in (STA-1605). */
const RENAMED_SOURCES: Readonly<Record<string, string>> = {
  "node_modules/@stackra/orm-fixture/package.json": JSON.stringify({
    name: "@stackra/orm-fixture",
    types: "./index.d.ts",
  }),
  "node_modules/@stackra/orm-fixture/index.d.ts": [
    "declare class PostgreSqlMikroORM {",
    "  readonly url: string;",
    "}",
    "export { PostgreSqlMikroORM as MikroORM };",
    "",
  ].join("\n"),
  "src/core/services/orm-health.service.ts": [
    'import { Service } from "@stackra/container";',
    'import { MikroORM } from "@stackra/orm-fixture";',
    "export class OrmHealthService extends Service {",
    "  constructor(readonly orm: MikroORM) {",
    "    super();",
    "  }",
    "}",
    "",
  ].join("\n"),
  "src/core/types/push-transport-driver-names.type.ts": [
    'declare module "@stackra/container" {',
    "  interface DriverRegistry {",
    '    "renamed.PushTransport": "web" | "expo";',
    "  }",
    "}",
    "export {};",
    "",
  ].join("\n"),
};

describe("createSourceReader on an import's own name and an authored driver stand-in (STA-1605)", async () => {
  const root = writeFixtureMember("renamed", RENAMED_SOURCES);
  const host = await openHost(join(root, "tsconfig.json"));
  const reader = createSourceReader(host, readMemberFacts(root));
  const classes = reader.sources.flatMap((file) => reader.classes(file));
  const keys = reader.driverRegistryKeys();
  host.close();

  it("names an imported class as its import does, which the generated wiring imports (TS2305)", () => {
    expect(classes.find((declared) => declared.name === "OrmHealthService")?.deps).toEqual([
      { class: { name: "MikroORM", from: "@stackra/orm-fixture" } },
    ]);
  });

  it("lists the DriverRegistry keys an authored augmentation of @stackra/container declares", () => {
    expect(keys).toEqual(["renamed.PushTransport"]);
  });
});
