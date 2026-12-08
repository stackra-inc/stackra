/**
 * Stackra file contract:
 * Purpose: unit tests of `scaffoldFeature`: a module with its first model (files, the owner by `@stackra/tenancy` or
 *          `--global`, the declared packages and their spec), a model's prefix kept clear of the registry and the
 *          member's own models, the next migration number, actions and queries named `<verb>-<model>` (keys, the L2
 *          permission added once, the `read` a query takes, a plural model, `--model`), the alter migration (nullable
 *          columns, the model's and the view's new fields with decorated ones first, so an action or query
 *          scaffolded after it type-checks), `--dry-run`, and every refusal: no service, a missing or existing
 *          module, an unknown model, a NOT NULL or create migration, a `--table` that is not snake_case or that no
 *          migration of the module creates, and a file that exists (nothing written); a query on a model with no
 *          Permissions class writes `read` at L0. Every source a run writes passes the doc-standard rule an app's
 *          own `stackra check` runs (R3 and R7 of the 0.34.0 CLI test matrix, STA-3462). The `catalog:` entries the
 *          new files name that the workspace lacks (the PGlite peers) go into its pnpm-workspace.yaml, only reported
 *          on a dry run (STA-3472), and a tenant-owned model in a tenancy service brings the `test:int` script and
 *          the Postgres container peers its generated isolation test runs on (STA-3471). The dependency maps it
 *          extends stay in code-point order (STA-2869).
 * Boundary: test only; writes a throwaway service in the OS temp directory and never formats (`format: false`); gen
 *           over the same output is `scaffold-feature-gen.function.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294; ADR 0305; ADR 0159; ADR 0239; ADR 0135; STA-2855;
 *                     STA-2869; STA-3462; STA-3471; STA-3472.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { checkDocFile } from "@stackra/repo-checks/node";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { scaffoldFeature } from "#node/feature-scaffold/functions/scaffold-feature.function";
import type { FeatureOptions } from "#node/feature-scaffold/types/feature-options.type";

let root: string;
let member: string;

/** A workspace with one service, `services/shop`, declaring `@stackra/*` as `catalog:stackra`. */
function writeService(dependencies: Record<string, string> = {}): void {
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - services/*\n");
  mkdirSync(join(member, "src"), { recursive: true });
  writeFileSync(
    join(member, "stackra.config.ts"),
    'import { ApiArea, defineService } from "@stackra/contracts";\n\nexport default defineService({ area: ApiArea.App });\n',
  );
  writeFileSync(
    join(member, "package.json"),
    `${JSON.stringify({ name: "@acme/service-shop", dependencies: { "@stackra/app": "catalog:stackra", ...dependencies } }, null, 2)}\n`,
  );
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-feature-"));
  member = join(root, "services/shop");
  writeService();
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** Runs a feature kind from inside the service. */
const run = (options: Omit<FeatureOptions, "cwd">) =>
  scaffoldFeature({ cwd: join(member, "src"), format: false, ...options });

/** A file of the service. */
const read = (path: string): string => readFileSync(join(member, path), "utf8");

/** The workspace's pnpm-workspace.yaml. */
const workspace = (): string => readFileSync(join(root, "pnpm-workspace.yaml"), "utf8");

/** The service's package.json. */
const manifest = () =>
  JSON.parse(read("package.json")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };

describe(scaffoldFeature, () => {
  it("makes a module with its first model, migration, service, view and permissions", () => {
    const made = run({ kind: "module", name: "orders", fields: "title:string,notes:text?" });

    expect(made.member).toBe(member);
    expect(made.created).toEqual([
      "src/modules/orders/access/order.permissions.ts",
      "src/modules/orders/database/migrations/0001-create-orders.migration.ts",
      "src/modules/orders/database/migrations/__tests__/0001-create-orders.migration.test.ts",
      "src/modules/orders/models/order.model.ts",
      "src/modules/orders/schemas/order-view.schema.ts",
      "src/modules/orders/services/order.service.ts",
    ]);
    const model = read("src/modules/orders/models/order.model.ts");
    expect(model).toContain(
      'export class Order extends Model.with(HasPublicId("ord"), Timestamps) {',
    );
    expect(model).toContain("  @Str({ max: 255 })\n  title!: string;");
    expect(model).toContain("  notes!: string | null;");
    const migration = read(
      "src/modules/orders/database/migrations/0001-create-orders.migration.ts",
    );
    expect(migration).toContain("export class CreateOrdersMigration extends Migration {");
    expect(migration).toContain(
      't.string("title", 255).notNull().comment("The title of the order.");',
    );
    expect(migration).toContain('t.string("notes").nullable().comment("The notes of the order.");');
    expect(migration).not.toContain("belongsToTenant");
    expect(read("src/modules/orders/access/order.permissions.ts")).toContain(
      "static readonly read = Permission.L0;",
    );
    expect(
      read("src/modules/orders/database/migrations/__tests__/0001-create-orders.migration.test.ts"),
    ).toContain("from orders.orders");
    // The packages the files and gen's wiring import, with the spec the service uses for `@stackra/*`.
    expect(manifest().dependencies).toMatchObject({
      "@stackra/console": "catalog:stackra",
      "@stackra/database": "catalog:stackra",
      "@stackra/iam": "catalog:stackra",
      "@stackra/model": "catalog:stackra",
      "@stackra/validation": "catalog:stackra",
      zod: "catalog:",
    });
    expect(manifest().devDependencies).toMatchObject({
      "@stackra/testing": "catalog:stackra",
      "@electric-sql/pglite": "catalog:",
    });
    expect(Object.keys(manifest().dependencies)).toEqual(
      Object.keys(manifest().dependencies).toSorted(),
    );
  });

  it("keeps package.json dependencies in code-point order, the order oxfmt's package.json sort keeps", () => {
    // `localeCompare` sorts `_` before `-` and an upper-case name among the lower-case ones; code-point order puts
    // `-` before `_` and every upper-case name before every lower-case one (STA-2869).
    writeService({ a_b: "1.0.0", "a-b": "1.0.0", JSONStream: "1.3.5" });
    run({ kind: "module", name: "orders" });

    const keys = Object.keys(manifest().dependencies);
    expect(keys).toEqual(keys.toSorted());
    expect(keys.indexOf("a-b")).toBeLessThan(keys.indexOf("a_b"));
    expect(keys.indexOf("JSONStream")).toBeLessThan(keys.indexOf("a-b"));
  });

  it("makes a tenant-owned model in a service that runs @stackra/tenancy, and a global one when asked", () => {
    writeService({ "@stackra/tenancy": "^0.33.1" });
    run({ kind: "module", name: "orders" });
    run({ kind: "model", name: "region", module: "orders", global: true });

    expect(read("src/modules/orders/models/order.model.ts")).toContain(
      'Model.with(BelongsToTenant, HasPublicId("ord"), Timestamps)',
    );
    expect(
      read("src/modules/orders/database/migrations/0001-create-orders.migration.ts"),
    ).toContain("      t.belongsToTenant();\n");
    expect(read("src/modules/orders/models/region.model.ts")).toContain(
      'Model.global(HasPublicId("reg"), Timestamps)',
    );
    expect(
      read("src/modules/orders/database/migrations/0002-create-regions.migration.ts"),
    ).not.toContain("belongsToTenant");
    // A tenancy service's wiring needs the actions, events, queues and crons tenancy runs on, and the crons'
    // SchedulerService takes its tick lock from @stackra/locking.
    expect(manifest().dependencies).toMatchObject({
      "@stackra/actions": "catalog:stackra",
      "@stackra/events": "catalog:stackra",
      "@stackra/locking": "catalog:stackra",
      "@stackra/queue": "catalog:stackra",
      "@stackra/scheduler": "catalog:stackra",
    });
  });

  it("keeps a new prefix clear of the registry and of the service's own models", () => {
    // `sch` belongs to `scheduler.schedule` in the shared registry.
    run({ kind: "module", name: "schedules" });
    run({ kind: "model", name: "order", module: "schedules" });
    run({ kind: "model", name: "ordinance", module: "schedules" });

    expect(read("src/modules/schedules/models/schedule.model.ts")).toContain('HasPublicId("sce")');
    expect(read("src/modules/schedules/models/order.model.ts")).toContain('HasPublicId("ord")');
    expect(read("src/modules/schedules/models/ordinance.model.ts")).toContain('HasPublicId("ori")');
    expect(() =>
      run({ kind: "model", name: "invoice", module: "schedules", prefix: "ord" }),
    ).toThrow("--prefix ord is the public id prefix of another model");
    expect(() =>
      run({ kind: "model", name: "invoice", module: "schedules", prefix: "INV" }),
    ).toThrow("--prefix INV is not 2 to 6 lowercase letters");
    expect(
      read("src/modules/schedules/database/migrations/0003-create-ordinances.migration.ts"),
    ).toContain("CreateOrdinancesMigration");
  });

  it("makes an action with its schemas and test, and adds its L2 permission once", () => {
    run({ kind: "module", name: "orders", fields: "title:string" });
    const made = run({ kind: "action", name: "create-order", module: "orders" });

    expect(made.created).toEqual([
      "src/modules/orders/actions/__tests__/create-order.action.test.ts",
      "src/modules/orders/actions/create-order.action.ts",
      "src/modules/orders/schemas/create-order-input.schema.ts",
      "src/modules/orders/schemas/create-order-output.schema.ts",
    ]);
    expect(made.changed).toContain(
      "src/modules/orders/access/order.permissions.ts (added create at L2)",
    );
    const action = read("src/modules/orders/actions/create-order.action.ts");
    expect(action).toContain('  key: "order.create",');
    // A create is not idempotent by itself, so the key is required, as the notes example's create (STA-3474).
    expect(action).toContain("  idempotency: Idempotency.Required,");
    expect(action).toContain("this.orders.create({");
    // An explicit field set after `super()`, never a parameter property (STA-3474).
    expect(action).toContain(
      "  private readonly orders: OrderService;\n\n  /**\n   * @param orders - writes the rows.\n   */\n  constructor(orders: OrderService) {\n    super();\n    this.orders = orders;\n  }",
    );
    expect(action).toContain("add an order.");
    expect(read("src/modules/orders/schemas/create-order-input.schema.ts")).toContain(
      "  @Str({ max: 255 })\n  title!: string;",
    );
    expect(read("src/modules/orders/schemas/create-order-output.schema.ts")).toContain(
      "export class CreateOrderOutput extends OrderView {}",
    );
    const permissions = read("src/modules/orders/access/order.permissions.ts");
    expect(permissions).toContain(
      "  static readonly read = Permission.L0;\n\n  /** Create an order. */\n  static readonly create = Permission.L2;\n}",
    );
    expect(manifest().dependencies).toMatchObject({
      "@stackra/actions": "catalog:stackra",
      "@stackra/events": "catalog:stackra",
      "@stackra/queue": "catalog:stackra",
    });
  });

  it("derives a custom verb, a multi-word model and a plural query from the name", () => {
    run({ kind: "module", name: "orders", model: "order-line" });
    const custom = run({ kind: "action", name: "mark-paid-order-line", module: "orders" });
    run({ kind: "query", name: "list-order-lines", module: "orders" });
    run({ kind: "query", name: "get-order-line", module: "orders" });
    run({ kind: "action", name: "approve", module: "orders", model: "order-line" });

    const action = read("src/modules/orders/actions/mark-paid-order-line.action.ts");
    expect(action).toContain('  key: "order_line.mark_paid",');
    expect(action).toContain("this.orderLines.findOneOrFail({ id: input.orderLineId })");
    expect(custom.notes).toEqual([
      "write what mark paid does in src/modules/orders/actions/mark-paid-order-line.action.ts (it loads the order line and answers it); for an action on the collection, not one row, use --collection",
    ]);
    expect(action).toContain("idempotency: Idempotency.Optional,");
    // The stand-in service records what it was asked and never throws (STA-3474). The check looks for the code that
    // rejects or throws, not the word: the stand-in's own doc says it "never throws".
    const neverThrows = /Promise\.reject|throw new|new Error/;
    const test = read("src/modules/orders/actions/__tests__/mark-paid-order-line.action.test.ts");
    expect(test).not.toMatch(neverThrows);
    expect(test).toContain("expect(asked).toEqual([{ id: orderLineId }]);");
    const getTest = read("src/modules/orders/queries/__tests__/get-order-line.query.test.ts");
    expect(getTest).not.toMatch(neverThrows);
    // The page input declares its own bounded `limit` and `cursor`, never `extends CursorInput` (STA-3474).
    const listInput = read("src/modules/orders/schemas/list-order-lines-input.schema.ts");
    expect(listInput).toContain("export class ListOrderLinesInput extends Schema {");
    expect(listInput).toContain("  @Int({ min: 1, max: 100 })\n  limit = 20;");
    expect(listInput).toContain("  cursor?: string;");
    expect(listInput).not.toContain("extends CursorInput");
    expect(read("src/modules/orders/queries/list-order-lines.query.ts")).toContain(
      "  constructor(orderLines: OrderLineService) {\n    super();\n    this.orderLines = orderLines;\n  }",
    );
    expect(read("src/modules/orders/schemas/mark-paid-order-line-input.schema.ts")).toContain(
      '  orderLineId!: PublicId<"ord">;',
    );
    expect(read("src/modules/orders/queries/list-order-lines.query.ts")).toContain(
      '  key: "order_line.list",',
    );
    expect(read("src/modules/orders/queries/get-order-line.query.ts")).toContain(
      '  key: "order_line.get",',
    );
    expect(read("src/modules/orders/actions/approve.action.ts")).toContain(
      '  key: "order_line.approve",',
    );
    const permissions = read("src/modules/orders/access/order-line.permissions.ts");
    expect(permissions).toContain("static readonly markPaid = Permission.L2;");
    // The queries read `read`, which the model wrote, so it is not added again.
    expect(permissions.match(/static readonly read/g)).toHaveLength(1);
  });

  it("makes an action on the collection with --collection: no id, POST, a count (STA-3474)", () => {
    run({ kind: "module", name: "audits", model: "audit-entry" });
    const made = run({
      kind: "action",
      name: "record-audit-entries",
      module: "audits",
      collection: true,
    });

    const action = read("src/modules/audits/actions/record-audit-entries.action.ts");
    expect(action).toContain('  key: "audit_entry.record",');
    expect(action).toContain("const count = await this.auditEntries.count();");
    expect(action).toContain("async handle(_input: RecordAuditEntriesInput, _ctx: ActionContext)");
    // The file contract wraps at 120 columns, so the check reads its lines joined.
    expect(action.replaceAll(/\n \*\s+/g, " ")).toContain("`POST` on the collection");
    const input = read("src/modules/audits/schemas/record-audit-entries-input.schema.ts");
    expect(input).toContain("export class RecordAuditEntriesInput extends Schema {}");
    expect(input).not.toContain("auditEntryId");
    expect(read("src/modules/audits/schemas/record-audit-entries-output.schema.ts")).toContain(
      "  @Int\n  count!: number;",
    );
    expect(made.notes).toEqual([
      "write what record does in src/modules/audits/actions/record-audit-entries.action.ts (it acts on the audit entries and answers how many) and the fields it takes in record-audit-entries-input.schema.ts",
    ]);
    // The docs read as sentences: "an audit entry", never "a audit entry".
    run({ kind: "action", name: "flag-audit-entry", module: "audits" });
    // The file contract wraps at 120 columns, so the check reads its lines joined.
    expect(
      read("src/modules/audits/actions/flag-audit-entry.action.ts").replaceAll(/\n \*\s+/g, " "),
    ).toContain("flag an audit entry.");
  });

  it("refuses --collection on create, update, delete and a query (STA-3474)", () => {
    run({ kind: "module", name: "orders" });
    expect(() =>
      run({ kind: "action", name: "create-order", module: "orders", collection: true }),
    ).toThrow("--collection is for a verb other than create, update or delete");
    expect(() =>
      run({ kind: "query", name: "search-orders", module: "orders", collection: true }),
    ).toThrow("--collection is for an action");
  });

  it("writes json and enum fields: the enum's Enum.of file, the type imports and the column calls (STA-3474)", () => {
    const made = run({
      kind: "module",
      name: "orders",
      fields: "title:string,details:json?,status:enum(draft|sent|paid)",
    });

    expect(made.created).toContain("src/modules/orders/enums/order-status.enum.ts");
    const enumeration = read("src/modules/orders/enums/order-status.enum.ts");
    expect(enumeration).toContain("export const OrderStatus = Enum.of({");
    expect(enumeration).toContain('  /** The draft status. */\n  Draft: "draft",');
    expect(enumeration).toContain("export type OrderStatus = Enum.Value<typeof OrderStatus>;");
    const model = read("src/modules/orders/models/order.model.ts");
    expect(model).toContain('import type { Json } from "@stackra/contracts";');
    expect(model).toContain(
      'import type { OrderStatus } from "#modules/orders/enums/order-status.enum";',
    );
    expect(model).toContain("  details!: Json | null;");
    expect(model).toContain("  status!: OrderStatus;");
    // A decorated field comes before the undecorated ones (`stackra(member-order)`).
    expect(model.indexOf("title!: string")).toBeLessThan(model.indexOf("details!: Json"));
    const migration = read(
      "src/modules/orders/database/migrations/0001-create-orders.migration.ts",
    );
    expect(migration).toContain('t.jsonb("details").nullable()');
    expect(migration).toContain('t.enum("status", ["draft", "sent", "paid"]).notNull()');
    expect(read("src/modules/orders/schemas/order-view.schema.ts")).toContain(
      'import type { Json, PublicId } from "@stackra/contracts";',
    );

    // An action and a query read the json and enum fields back and sample them.
    run({ kind: "action", name: "create-order", module: "orders" });
    const input = read("src/modules/orders/schemas/create-order-input.schema.ts");
    expect(input).toContain('import type { Json } from "@stackra/contracts";');
    expect(input).toContain(
      'import type { OrderStatus } from "#modules/orders/enums/order-status.enum";',
    );
    expect(input).toContain("  details?: Json | null;");
    const test = read("src/modules/orders/actions/__tests__/create-order.action.test.ts");
    expect(test).toContain('status: "draft"');
    expect(test).toContain('details: { note: "x" }');

    // A migration adds an enum to the model, with its file and its type import.
    run({
      kind: "migration",
      name: "add-stage-to-orders",
      module: "orders",
      fields: "stage:enum(new|used)?",
    });
    expect(read("src/modules/orders/enums/order-stage.enum.ts")).toContain('Used: "used",');
    expect(read("src/modules/orders/models/order.model.ts")).toContain(
      'import type { OrderStage } from "#modules/orders/enums/order-stage.enum";',
    );
    // The view gets the enum field too, with the same `import type`, so it compiles on its own (STA-3462).
    const stagedView = read("src/modules/orders/schemas/order-view.schema.ts");
    expect(stagedView).toContain("  stage!: OrderStage | null;");
    expect(stagedView).toContain(
      'import type { OrderStage } from "#modules/orders/enums/order-stage.enum";',
    );
  });

  it("refuses an enum with no model, a bad code or a code given twice (STA-3474)", () => {
    run({ kind: "module", name: "orders" });
    expect(() =>
      run({
        kind: "migration",
        name: "add-stage-to-legacy",
        module: "orders",
        table: "legacy_orders",
        fields: "stage:enum(new|used)?",
      }),
    ).toThrow("--fields: stage is an enum, which belongs to a model");
    expect(() =>
      run({ kind: "model", name: "invoice", module: "orders", fields: "state:enum(Open|closed)" }),
    ).toThrow("--fields: state's codes are snake_case words separated by |");
    expect(() =>
      run({ kind: "model", name: "invoice", module: "orders", fields: "state:enum(open|open)" }),
    ).toThrow("--fields: state names a code twice");
  });

  it("adds the read permission a query takes to a Permissions class that lacks it", () => {
    run({ kind: "module", name: "orders" });
    writeFileSync(
      join(member, "src/modules/orders/access/order.permissions.ts"),
      'import { Permission, Permissions } from "@stackra/iam";\n\nexport class OrderPermissions extends Permissions {\n  static readonly cancel = Permission.L1;\n}\n',
    );
    const query = run({ kind: "query", name: "list-orders", module: "orders" });
    const action = run({ kind: "action", name: "cancel-order", module: "orders" });

    expect(query.changed).toContain(
      "src/modules/orders/access/order.permissions.ts (added read at L0)",
    );
    expect(read("src/modules/orders/access/order.permissions.ts")).toContain(
      "static readonly read = Permission.L0;",
    );
    expect(action.notes).toContain(
      "src/modules/orders/access/order.permissions.ts: cancel is L1, but an action writes, so gen wants L2 or above",
    );
  });

  it("writes `read` at L0, not the query's verb, when the model has no Permissions class", () => {
    run({ kind: "module", name: "orders" });
    rmSync(join(member, "src/modules/orders/access/order.permissions.ts"));
    const query = run({ kind: "query", name: "list-orders", module: "orders" });

    expect(query.created).toContain("src/modules/orders/access/order.permissions.ts");
    const permissions = read("src/modules/orders/access/order.permissions.ts");
    expect(permissions).toContain("static readonly read = Permission.L0;");
    expect(permissions).not.toContain("static readonly list");
  });

  it("writes the next migration, nullable, and adds its fields to the model", () => {
    run({ kind: "module", name: "orders", fields: "notes:text?" });
    const made = run({
      kind: "migration",
      name: "add-sku-to-orders",
      module: "orders",
      fields: "sku:string?,paidAt:timestamp?",
    });

    expect(made.created).toEqual([
      "src/modules/orders/database/migrations/0002-add-sku-to-orders.migration.ts",
      "src/modules/orders/database/migrations/__tests__/0002-add-sku-to-orders.migration.test.ts",
    ]);
    const migration = read(
      "src/modules/orders/database/migrations/0002-add-sku-to-orders.migration.ts",
    );
    expect(migration).toContain('schema.table("orders", (t: Blueprint) => {');
    expect(migration).toContain(
      't.string("sku", 255).nullable().comment("The sku of the order.");',
    );
    expect(migration).toContain(
      't.timestamp("paid_at").nullable().comment("The paid at of the order.");',
    );
    // Decorated fields lead the class body, plain ones follow the fields already there.
    expect(read("src/modules/orders/models/order.model.ts")).toContain(
      "{\n  /** The sku of the order. */\n  @Str({ max: 255 })\n  sku!: string | null;\n\n  /** The notes of the order. */\n  notes!: string | null;\n\n  /** The paid at of the order. */\n  paidAt!: Date | null;\n}",
    );
    expect(read("src/modules/orders/models/order.model.ts")).toContain(
      'import { Str } from "@stackra/validation";',
    );
    // The view gets the same fields, in the same order, so the actions and queries that copy them type-check.
    const view = read("src/modules/orders/schemas/order-view.schema.ts");
    expect(view).toContain(
      "{\n  /** The sku of the order. */\n  @Str({ max: 255 })\n  sku!: string | null;\n\n",
    );
    expect(view).toContain(
      "  /** When the order was created. */\n  createdAt!: Date;\n\n  /** The paid at of the order. */\n  paidAt!: Date | null;\n}",
    );
    expect(view).toContain('import { Schema, Str } from "@stackra/validation";');
    expect(made.changed).toContain(
      "src/modules/orders/schemas/order-view.schema.ts (added sku, paidAt)",
    );
    expect(made.notes).toContain("add the new fields to the inputs that should carry them");
  });

  // R3 of the 0.34.0 CLI test matrix: `create-order` after `add-due-at-to-orders` copied `dueAt` into an object typed
  // by `OrderView`, which lacked it (TS2353). The view now carries every field the model has.
  it("keeps the view in step with the model, so an action or query after a migration maps only view fields", () => {
    run({ kind: "module", name: "orders", fields: "title:string" });
    run({
      kind: "migration",
      name: "add-due-at-to-orders",
      module: "orders",
      fields: "dueAt:timestamp?",
    });
    run({ kind: "action", name: "create-order", module: "orders" });
    run({ kind: "query", name: "list-orders", module: "orders" });

    const view = read("src/modules/orders/schemas/order-view.schema.ts");
    const declared = [...view.matchAll(/^ {2}([a-zA-Z]\w*)[!?]:/gm)].map(([, name]) => name);
    // Every field the action and the query copy into the view is a property of the view.
    for (const path of [
      "src/modules/orders/actions/create-order.action.ts",
      "src/modules/orders/queries/list-orders.query.ts",
    ]) {
      const copied = [...read(path).matchAll(/(\w+): row\.\w+/g)].map(([, name]) => name);
      expect(copied).toContain("dueAt");
      for (const name of copied) expect(declared).toContain(name);
    }
  });

  // R7 of the 0.34.0 CLI test matrix: `--table order_flags` wrote an ALTER for a table nothing creates, and every
  // later migration replay failed.
  it("refuses a --table no migration of the module creates, and alters one that a migration creates", () => {
    run({ kind: "module", name: "orders" });

    expect(() =>
      run({
        kind: "migration",
        name: "add-flag-to-bills",
        module: "orders",
        table: "order_flags",
        fields: "flagged:bool?",
      }),
    ).toThrow(
      new CliUsageError(
        "--table order_flags: no migration of orders creates it; create it first with `stackra new model <name> --module orders`, or name a table one of its migrations creates",
      ),
    );
    expect(
      existsSync(
        join(member, "src/modules/orders/database/migrations/0002-add-flag-to-bills.migration.ts"),
      ),
    ).toBe(false);

    const made = run({
      kind: "migration",
      name: "add-flag",
      module: "orders",
      table: "orders",
      fields: "flagged:bool?,note:text?",
    });
    expect(made.created).toContain(
      "src/modules/orders/database/migrations/0002-add-flag.migration.ts",
    );
    const migration = read("src/modules/orders/database/migrations/0002-add-flag.migration.ts");
    expect(migration).toContain('schema.table("orders", (t: Blueprint) => {');
    // With `--table` the docs name the table's row: the singular of the table.
    expect(migration).toContain('t.string("note").nullable().comment("The note of the order.");');
  });

  it("writes sources that pass the doc-standard rule of the created app", () => {
    run({
      kind: "module",
      name: "orders",
      fields: "title:string,notes:text?,paid:bool,amount:int",
    });
    run({
      kind: "model",
      name: "invoice",
      module: "orders",
      fields: "ref:string?,dueAt:timestamp?",
    });
    run({
      kind: "migration",
      name: "add-due-at-to-orders",
      module: "orders",
      fields: "dueAt:timestamp?",
    });
    const made = [
      run({ kind: "action", name: "create-order", module: "orders" }),
      run({ kind: "action", name: "update-order", module: "orders" }),
      run({ kind: "action", name: "delete-order", module: "orders" }),
      run({ kind: "action", name: "cancel-order", module: "orders" }),
      run({ kind: "query", name: "get-order", module: "orders" }),
      run({ kind: "query", name: "list-orders", module: "orders" }),
    ];

    const paths = new Set([
      "src/modules/orders/models/order.model.ts",
      "src/modules/orders/models/invoice.model.ts",
      "src/modules/orders/schemas/order-view.schema.ts",
      "src/modules/orders/schemas/invoice-view.schema.ts",
      "src/modules/orders/access/order.permissions.ts",
      "src/modules/orders/access/invoice.permissions.ts",
      "src/modules/orders/database/migrations/0001-create-orders.migration.ts",
      "src/modules/orders/database/migrations/0002-create-invoices.migration.ts",
      "src/modules/orders/database/migrations/0003-add-due-at-to-orders.migration.ts",
      ...made.flatMap((result) => result.created),
    ]);
    const sources = [...paths].filter((path) => !path.includes("__tests__"));
    expect(sources.length).toBeGreaterThan(10);
    for (const path of sources) expect(checkDocFile(path, read(path))).toEqual([]);
  });

  it("lists the files on a dry run and writes nothing", () => {
    const made = run({ kind: "module", name: "orders", dryRun: true });

    expect(made.created).toContain("src/modules/orders/models/order.model.ts");
    expect(existsSync(join(member, "src/modules/orders"))).toBe(false);
    expect(manifest().dependencies).toEqual({ "@stackra/app": "catalog:stackra" });
  });

  it.each([
    [{ kind: "widget", name: "orders" }, "name the kind: module, model, migration, action, query"],
    [{ kind: "module", name: "Orders" }, "name it in kebab-case, such as orders"],
    [{ kind: "model", name: "order" }, "a model needs --module <key>, a folder under src/modules/"],
    [
      { kind: "model", name: "order", module: "orders" },
      "src/modules/orders does not exist; make it with `stackra new module orders`",
    ],
    [
      { kind: "action", name: "create-order", module: "orders", model: "Order" },
      "--model Order is not kebab-case",
    ],
  ])("refuses %o", (options, message) => {
    expect(() => run(options)).toThrow(new CliUsageError(message));
  });

  it("refuses a module that exists, an unknown model and a migration it cannot write", () => {
    run({ kind: "module", name: "orders" });

    expect(() => run({ kind: "module", name: "orders" })).toThrow(
      "src/modules/orders already exists",
    );
    expect(() => run({ kind: "action", name: "refund-payment", module: "orders" })).toThrow(
      "name the model: write the action as <verb>-<model> (such as create-order) or pass --model",
    );
    expect(() =>
      run({ kind: "query", name: "list-orders", module: "orders", model: "payment" }),
    ).toThrow("payment is not a model of orders");
    expect(() => run({ kind: "migration", name: "create-payments", module: "orders" })).toThrow(
      "a table is created with its model",
    );
    expect(() => run({ kind: "migration", name: "add-sku", module: "orders" })).toThrow(
      "a migration needs --fields",
    );
    for (const table of ["Orders", "order-lines", "2orders", "orders;drop", "_orders"])
      expect(() =>
        run({ kind: "migration", name: "add-sku", module: "orders", table, fields: "sku:string?" }),
      ).toThrow(`--table ${table} is not snake_case`);
    expect(() =>
      run({ kind: "migration", name: "add-sku", module: "orders", fields: "sku:string" }),
    ).toThrow(
      "an added column is nullable, so rows written before it stay valid: write sku:<type>?",
    );
  });

  it("refuses a file that exists and writes nothing", () => {
    run({ kind: "module", name: "orders" });
    run({ kind: "action", name: "create-order", module: "orders" });
    const before = read("src/modules/orders/access/order.permissions.ts");

    expect(() => run({ kind: "action", name: "create-order", module: "orders" })).toThrow(
      "already there, nothing written: src/modules/orders/actions/create-order.action.ts",
    );
    expect(read("src/modules/orders/access/order.permissions.ts")).toBe(before);
  });

  it("adds the catalog entries the new files name to the workspace, writing nothing on a dry run (R2)", () => {
    const before = workspace();
    const planned = run({ kind: "module", name: "orders", dryRun: true });
    expect(planned.changed).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\.\.\/\.\.\/pnpm-workspace\.yaml \(added /)]),
    );
    expect(workspace()).toBe(before);

    const made = run({ kind: "module", name: "orders" });
    expect(made.changed).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\.\.\/\.\.\/pnpm-workspace\.yaml \(added /)]),
    );
    for (const name of [
      "@electric-sql/pglite",
      "@electric-sql/pglite-pgvector",
      "@mikro-orm/pglite",
    ])
      expect(workspace()).toContain(`"${name}":`);
    // A plain service's model brings no integration tier: gen writes no isolation test without tenancy.
    expect((JSON.parse(read("package.json")) as { scripts?: unknown }).scripts).toBeUndefined();
    // The next scaffold finds every entry there and leaves the file alone.
    const after = workspace();
    const next = run({ kind: "model", name: "region", module: "orders" });
    expect(next.changed.some((change) => change.includes("pnpm-workspace.yaml"))).toBe(false);
    expect(workspace()).toBe(after);
  });

  it("gives a tenancy service test:int and the container peers with its first tenant-owned model", () => {
    writeService({ "@stackra/tenancy": "catalog:stackra" });
    const made = run({ kind: "module", name: "orders" });
    expect(made.changed).toContain(
      "package.json (added the test:int script: stackra test --tier int)",
    );
    const pkg = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.scripts["test:int"]).toBe("stackra test --tier int");
    expect(pkg.devDependencies).toMatchObject({
      "@testcontainers/postgresql": "catalog:",
      testcontainers: "catalog:",
    });
    expect(readFileSync(join(root, "pnpm-workspace.yaml"), "utf8")).toContain(
      '"@testcontainers/postgresql":',
    );
    // A global model in the same service adds no second script.
    const region = run({ kind: "model", name: "region", module: "orders", global: true });
    expect(region.changed.some((change) => change.includes("test:int"))).toBe(false);
  });

  it("refuses outside a service", () => {
    writeFileSync(join(member, "stackra.config.ts"), "export default definePackage({});\n");

    expect(() => run({ kind: "module", name: "orders" })).toThrow(`${member} is not a service`);
    expect(() =>
      scaffoldFeature({ kind: "module", name: "orders", cwd: root, format: false }),
    ).toThrow("run it inside a service");
  });
});
