/**
 * Stackra file contract:
 * Purpose: `MemberIR`, everything discovery read from one member: its facts, modules, kind classes, shapes, enums,
 *          file exports, shell slots and slot fills, its lang catalogues and those its declared packages ship, its `I18n` key references, the anchors its components declare and the anchor keys its source refers to, the services its files import a client from, the committed manifests of its dependencies and of the services it injects a client of (and, for a relay service, of every publishing sibling), and which
 *          of those services exist in the workspace. Every gen output is a pure function of it.
 * Boundary: a type only. The committed `stackra.manifest.json` is the IR other members read (ADR 0127 2026-10-24
 *           note: `ir` folds into gen); this in-memory form never leaves a gen run.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 10, 20 and 25); ADR 0295 (decisions 1 and 7); ADR 0305 (rules 15 and 16); ADR 0260
 *                     (decision 3: clients from the producer's manifest); STA-1298 (package catalogues, key references);
 *                     ADR 0438 (shell slots and fills, stackra-03); ADR 0490 (anchors, STA-1631); STA-2933 (adopted Encore names); ADR 0091
 *                     (amendment of 2026-12-05: the probe routes' owner, STA-3274); ADR 0296 (a service's runway queues, STA-2050).
 */
import type { EncoreNames, Json, StackraManifest } from "@stackra/contracts";

import type { AnchorIR } from "#core/types/anchor-ir.type";
import type { ClassRef } from "#core/types/class-ref.type";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { DeprecatedTraitIR } from "#core/types/deprecated-trait-ir.type";
import type { EnumIR } from "#core/types/enum-ir.type";
import type { FileExports } from "#core/types/file-exports.type";
import type { GenError } from "#core/types/gen-error.type";
import type { QueueSettings } from "#core/types/queue-settings.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { SlotFillIR } from "#core/types/slot-fill-ir.type";
import type { SlotIR } from "#core/types/slot-ir.type";
import type { WorkerTargetIR } from "#core/types/worker-target-ir.type";

/** What gen read from one member. */
export interface MemberIR {
  /** The member key: the folder name in snake_case. */
  readonly member: string;

  /** The package name. */
  readonly package: string;

  /** The package version. */
  readonly version: string;

  /** Where the member sits: a package (`src/node` is its module), a service or app (`src/modules/*`), a worker. */
  readonly layout: "package" | "service" | "app" | "worker";

  /** `app` when `stackra.config.ts` calls `defineApp`. */
  readonly kind?: "app";

  /** The `area` of `defineApp` (the area it calls) or `defineService` (its endpoints' default area). */
  readonly area?: string;

  /** The `targets` of `defineApp`. */
  readonly targets?: readonly string[];

  /**
   * The `encore.endpoints` section of `defineService` as static data (STA-2934): `mode` is the code of its
   * `EncoreEndpointMode` case (`typed`), or the text as written when it is not one (`checkEncoreEndpoints` refuses it);
   * `actor` is as written; `encorePath` is true when the member's `tsconfig.json` maps `"~encore/*"` to
   * `["./encore.gen/*"]`, which Encore's bundler needs for the generated `~encore/auth` import. Absent when the section
   * is, which is raw mode.
   */
  readonly encoreEndpoints?: {
    readonly mode: string;
    readonly actor?: unknown;
    readonly encorePath?: true;
  };

  /**
   * True for the service that serves its app's probe routes, `GET /healthz` and `GET /readyz` (`PROBE_PATHS`): every
   * standalone service (its own app), and inside a host app its first member or the one the root runway's
   * `probes.service` names (`probeOwnerOf`, read by `probeOwnership` in `generate`). The Encore API emitter then writes
   * one raw public endpoint per path, answered by `app.probe`. Absent for every other member and in an IR built by
   * hand (STA-3274).
   */
  readonly probes?: true;

  /**
   * The member keys the engine bundles into this service's image (`encoreBundleOf`: every member of its host app, or
   * itself when standalone), set by `generate` for a runtime service. The server entry hands it to `createApp` as
   * `bundle`, so `STACKRA_HOSTED_SERVICES` is checked against it before boot (STA-3273). Absent in an IR built by hand.
   */
  readonly bundle?: readonly string[];

  /**
   * The Encore names a service adopts from an existing Encore app (`defineService({ encore })`), as static data;
   * absent when it writes none. `encoreResourcesOf` checks and records them (STA-2933).
   */
  readonly encore?: EncoreNames;

  /**
   * The source text of a `defineService({ encore })` value that is not written inline as an object (a reference such
   * as `NAMES`, which gen cannot read without running the config); `encoreResourcesOf` refuses it, so the service
   * never falls back to derived names silently (STA-2933).
   */
  readonly encoreNotInline?: string;

  /**
   * Why a service's `defineService` argument is not static data gen can read (a shorthand `{ encore }`, a spread, a
   * call, a reference, or no `export default defineService(` call found). Gen cannot see whether it adopts Encore
   * names, so `encoreResourcesOf` refuses it rather than derive fresh ones (STA-2933).
   */
  readonly serviceDefinitionNotStatic?: string;

  /**
   * An app's `defineApp` argument as static data (a reference such as `Target.Ios` is its source text) and the
   * PascalCase alternate icon sets under `assets/app-icons/`. Absent for a member that calls no `defineApp` and in an
   * IR built by hand.
   */
  readonly app?: {
    readonly definition: Readonly<Record<string, unknown>>;
    readonly icons: readonly string[];
  };

  /**
   * True for a v2 service, one with an authored `src/main.ts` (the shape `checkService` accepts until STA-344): gen
   * writes it no runtime entry, tool config or Encore app, since its own entry and configs run it.
   */
  readonly authoredMain?: true;

  /** The authored root module, when the member writes one (ADR 0305 rule 15). */
  readonly rootModule?: ClassRef;

  /** The module keys, in source order of their folders. */
  readonly modules: readonly string[];

  /** Every kind class, sorted by file then name. */
  readonly classes: readonly DeclaredClass[];

  /**
   * The tree each resource class records, by the class's source file: `describeResource` run once through the CLI's
   * module loader, each class in it written as `{ $class }`. Absent for a member with no resource and in an IR built by
   * hand, whose resources are recorded without a tree (STA-1947).
   */
  readonly resourceTrees?: Readonly<Record<string, Json>>;

  /** Every shape class. */
  readonly shapes: readonly ShapeIR[];

  /** Every `Enum.of` the member declares. */
  readonly enums: readonly EnumIR[];

  /** The exports of each source file. */
  readonly files: readonly FileExports[];

  /** The traits the member deprecates through `createTrait`'s `deprecated` option; absent when none (STA-2836). */
  readonly deprecatedTraits?: readonly DeprecatedTraitIR[];

  /** Every exported `defineSlot` the member declares (a shell package). Absent when none (ADR 0438). */
  readonly slots?: readonly SlotIR[];

  /** Every exported `fillSlot` the member declares (a product UI package). Absent when none (ADR 0438). */
  readonly fills?: readonly SlotFillIR[];

  /**
   * Every dependency package name (dependencies, then devDependencies), so the boot knows the platform packages a
   * member runs before they commit a manifest. Absent in an IR built by hand.
   */
  readonly packages?: readonly string[];

  /**
   * The package names of `dependencies` alone, without `devDependencies`: a member hosts console commands only from
   * these, since its console runs where dev tooling is not installed. Absent in an IR built by hand.
   */
  readonly runtimePackages?: readonly string[];

  /** The workspace and `@stackra/*` dependencies that commit a manifest, in package.json order. */
  readonly dependencies: readonly {
    readonly package: string;
    readonly manifest: StackraManifest;
  }[];

  /**
   * The undeclared `@stackra/*` packages the declared packages' manifests wire from, found through the packages that
   * brought them in, each with the packages its own manifest wires from, and the version specifier the member uses
   * for its `@stackra/*` dependencies. Read only to refuse the whole missing set at once; never hosted. Absent when
   * none, and in an IR built by hand.
   */
  readonly transitiveDependencies?: {
    readonly specifier: string;
    readonly packages: readonly {
      readonly package: string;
      readonly requires: readonly string[];
    }[];
  };

  /**
   * The dependencies the member imports only through their `./contracts` entry, each with the part of its manifest a
   * host carries (its contracts events). They are hosted contracts-only: no model, migration or action (STA-2567).
   * Absent when none, and in an IR built by hand.
   */
  readonly contractsDependencies?: readonly {
    readonly package: string;
    readonly manifest: StackraManifest;
  }[];

  /**
   * The committed manifests of the services the member injects a generated client of (`#stackra/clients/<service>`),
   * found beside the member, with the folder each sits in (absent in an IR built by hand: the service key is used).
   * Absent in an IR built by hand. A service with no folder came from a contract package (STA-1820).
   */
  readonly services?: readonly {
    readonly member: string;
    readonly folder?: string;
    /** The contract package the manifest came from (`stackra.kind` `contract`); absent for a sibling folder. */
    readonly package?: string;
    readonly manifest: StackraManifest;
  }[];

  /**
   * The `events` block of each environment of a service's `runway.yaml` that has one (ADR 0511 decisions 16 and 17):
   * the signing key's secret name, the public keys (current first) and the subscribers in other apps. Absent when no
   * environment has one, and in an IR built by hand.
   */
  readonly eventsRelay?: Readonly<
    Record<
      string,
      {
        readonly signingKey: string;
        readonly keys: readonly { readonly id: string; readonly publicKey: string }[];
        readonly subscribers: readonly {
          readonly member: string;
          readonly inbox: string;
          readonly events: readonly string[];
        }[];
      }
    >
  >;

  /**
   * Runway's `config` values of a service for each environment, by config key (ADR 0296: the last layer): the root's
   * `defaults.service.config` with the member's own `config` over it, field by field (STA-2798). Absent when no
   * environment sets one, and in an IR built by hand.
   */
  readonly runwayConfig?: Readonly<
    Record<string, Readonly<Record<string, Readonly<Record<string, unknown>>>>>
  >;

  /**
   * The `queues` block of each environment of a service's `runway.yaml` that has one, by environment and then queue
   * (ADR 0296): the settings `emitEncoreQueues` applies to each queue's Encore subscription and `checkQueueSettings`
   * checks (STA-2050). Absent when no environment has one, and in an IR built by hand.
   */
  readonly queueSettings?: Readonly<Record<string, Readonly<Record<string, QueueSettings>>>>;

  /**
   * The Workers target of a service (ADR 0542 decision 2): present when at least one environment of its `runway.yaml`
   * sends the services kind to `cloudflare-workers`. Absent, gen writes no Workers file, and in an IR built by hand.
   */
  readonly workers?: WorkerTargetIR;

  /**
   * The committed manifests of every other service beside the member that publishes an integration event, with the
   * folder each sits in. Read only for a member with a relay listener (ADR 0260 decision 4), whose events target
   * subscribes it to all of their topics. Absent otherwise and in an IR built by hand.
   */
  readonly publishers?: readonly {
    readonly member: string;
    readonly folder: string;
    readonly manifest: StackraManifest;
  }[];
  /**
   * The consumed services that exist beside the member (a folder with a package.json), with or without a committed
   * manifest. The manifest pass skips these instead of refusing them, since their manifests come in the same run.
   */
  readonly workspaceServices?: readonly string[];

  /**
   * The services any own source file (tests included) imports from `#stackra/clients/<service>`, with the first file
   * that does, so an app that only reads a client's queries in a route still gets the client file. Absent when none.
   */
  readonly clientImports?: readonly { readonly service: string; readonly file: string }[];

  /**
   * The `DriverRegistry` keys an authored augmentation in the member's program already declares (a package's stand-in
   * naming every driver of its port, ADR 0263 decision 9). The wiring's augmentation leaves them out: a second
   * declaration of a key with other names is TS2717 (STA-1605). Absent when there is none.
   */
  readonly authoredDriverKeys?: readonly string[];

  /**
   * The lang catalogues under `assets/lang/<locale>/<namespace>.json`: locale to namespace to the parsed JSON. The
   * i18n target writes `#stackra/i18n` from it. Absent when the member has no `assets/lang`.
   */
  readonly catalogues?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;

  /**
   * The lang catalogues of each declared `@stackra/*` package that ships `assets/lang`, in package.json order, then of
   * each service the member consumes through a client (STA-1363): the i18n target merges their namespaces into `I18n`
   * (`I18n.loyalty_kit.*`, `I18n.orders.*`). `from` is a service's lang folder relative to the member root (a
   * package's is reached through its `./assets/*` export). Absent when none ships one (STA-1298).
   */
  readonly packageCatalogues?: readonly {
    readonly package: string;
    readonly from?: string;
    /**
     * The consumed service's member key (`geography`), for a service's catalogues; absent for a package. A service
     * namespace one of the member's own modules also has lives under it (`geography.rates`, `clientNamespace`).
     */
    readonly service?: string;
    readonly catalogues: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  }[];

  /**
   * Every write in the member's own non-test files that skips the unit of work, so no ORM subscriber sees it: a
   * `nativeInsert`/`nativeUpdate`/`insert`/`insertMany` or query-builder insert or update naming a model class
   * (`target` is the class), or a raw `insert into`/`update` statement (`target` is the table as written, schema
   * included when written). `checkEncryptedFields` refuses one on an encrypted model. Absent when none (stackra-262).
   */
  readonly nativeWrites?: readonly {
    readonly file: string;
    readonly line: number;
    readonly column: number;
    readonly method: string;
    readonly target: string;
  }[];

  /**
   * Every `t.searchable({ text, filters })` call in the member's own migrations, in apply order, with the table it
   * gives search columns and that table's module; `checkSearchableDrift` refuses a `@Searchable` facet that differs
   * from the latest one (`searchable_columns_drift`). Absent when none (data-layer gap se10).
   */
  readonly searchableColumns?: readonly {
    readonly file: string;
    readonly module: string;
    readonly table: string;
    readonly text: readonly string[];
    readonly filters: readonly string[];
    /** The call's `version` literal (a shadow-column rebuild), absent for the live columns. */
    readonly version?: number;
  }[];

  /**
   * Every `schema.create`/`schema.table` block of the member's own migrations, in apply order, with its table, module
   * and file and whether it gives the table its owner policy (`t.belongsToTenant(...)`, or the `tenant_id` policy it
   * compiles to, written directly); `checkModelScope` refuses an owned model whose table never gets it
   * (`model_tenancy_migration_missing`). Absent when none.
   */
  readonly migrationTables?: readonly {
    readonly file: string;
    readonly module: string;
    readonly table: string;
    readonly ownerColumn: boolean;
    /**
     * The columns the block adds through a Blueprint column method, each with that method (`jsonb`, `string`), so
     * `checkHatchColumns` can refuse a `@Field(zod)` model field whose column is not `jsonb`. Absent in an IR read
     * before the column scan.
     */
    readonly columns?: readonly { readonly name: string; readonly method: string }[];
  }[];

  /**
   * Every `I18n.<namespace>.<path>` chain in the member's own files that import `#stackra/i18n`, as path segments
   * with its place; a key no merged catalogue ships is refused (`i18n_key_missing`). Absent when none (STA-1298).
   */
  readonly i18nReferences?: readonly {
    readonly file: string;
    readonly line: number;
    readonly column: number;
    readonly path: readonly string[];
  }[];

  /**
   * Every `anchor="<key>"` the member's components declare (a client tool target, ADR 0490 decision 1), with its place.
   * Absent when none (STA-1631).
   */
  readonly anchors?: readonly AnchorIR[];

  /**
   * Every `anchor: "<key>"` property in the member's source (a tour step or an answer pointing at an anchor), with its
   * place; `anchor_undeclared` refuses one no anchor declares. Absent when none (STA-1631).
   */
  readonly anchorReferences?: readonly AnchorIR[];

  /** What discovery refused. */
  readonly errors: readonly GenError[];
}
