/**
 * Stackra file contract:
 * Purpose: `StackraManifest`, the type of a member's committed `stackra.manifest.json`: its locked identities and the
 *          contract a host, a conformance test and `stackra gen --check` read.
 * Boundary: a type only, for reading the file (`json as StackraManifest`). The header and the identity fields of the
 *           sections every consumer reads are typed; each entry and the other sections stay open, because gen writes
 *           the file and each target adds sections as it lands. Enum-valued fields are typed `string`, since a JSON
 *           import widens them.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 10, 20 and 22: the committed manifest locks identities), ADR 0295.
 */
import type { EncoreResource } from "#core/types/encore-resource.type";
import type { Json } from "#core/types/json.type";

/** A member's `stackra.manifest.json`, written by `stackra gen` and committed at the member root. */
export type StackraManifest = {
  /** The generated-file notice gen writes at the top. */
  readonly $comment?: string;
  /** The member key, derived from the package name (`loyalty_kit`). */
  readonly member: string;
  /** The package name (`@acme/loyalty-kit`). */
  readonly package: string;
  /**
   * The member's package version. The manifest has no format version: its sections are additive, and a reader treats
   * a missing section as empty.
   */
  readonly version: string;
  /** `app` for an app member; absent for a service and a package. */
  readonly kind?: string;
  /** The member's `ApiArea` code. */
  readonly area?: string;
  /** An app's `Target` codes. */
  readonly targets?: readonly string[];
  /** The member's modules, with their exported classes and module dependencies. */
  readonly modules?: readonly {
    readonly key: string;
    readonly class?: string;
    readonly from?: string;
    readonly exports?: readonly string[];
    readonly dependsOn: readonly string[];
    readonly [field: string]: unknown;
  }[];
  /** The locked actions and queries. */
  readonly actions?: readonly {
    /** The locked identity, `<module>.<model>.<verb>@<major>`. */
    readonly key: string;
    /** `action` or `query`. */
    readonly kind: string;
    readonly module: string;
    readonly class: string;
    readonly permission: string;
    /** `L0` to `L4`. */
    readonly risk: string;
    readonly actors?: readonly string[];
    readonly [field: string]: unknown;
  }[];
  /** The locked events, by wire name. */
  readonly events?: readonly {
    /** The wire name, `<module>.<name>.v<n>`; a domain event, which carries no `version`, has no `.v<n>`. */
    readonly name: string;
    readonly module: string;
    readonly class: string;
    readonly kind: string;
    readonly version?: number;
    readonly [field: string]: unknown;
  }[];
  /** The derived permissions and their risk levels. */
  readonly permissions?: readonly {
    readonly key: string;
    readonly risk: string;
    readonly [field: string]: unknown;
  }[];
  /** The refusal codes the member can return. */
  readonly errors?: readonly {
    /** The refusal code, derived from the class name. */
    readonly code: string;
    readonly kind: string;
    readonly [field: string]: unknown;
  }[];
  /** The member's models, their tables and public id prefixes. */
  readonly models?: readonly {
    readonly key: string;
    readonly table: string;
    /** The public id prefix. */
    readonly publicId: string;
    readonly traits: readonly string[];
    readonly [field: string]: unknown;
  }[];
  /** The drivers the member binds to ports. */
  readonly drivers?: readonly {
    readonly port: string;
    /** The port key, `<member>.<Port>`. */
    readonly key: string;
    readonly [field: string]: unknown;
  }[];
  /** The console commands the member declares, and those its hosted packages contribute (`from`); absent when none. */
  readonly commands?: readonly {
    /** The command name, `db:migrate`. */
    readonly name: string;
    readonly aliases: readonly string[];
    readonly hidden: boolean;
    /** Whether each run is recorded through `CommandAudit`. */
    readonly audit: boolean;
    /** A package's own binary command, never merged into a host. */
    readonly bin: boolean;
    readonly class: string;
    /** The source file, relative to the member root (or to the package that contributes it). */
    readonly file: string;
    /** The entry that exports the class (`node` for a package's `./node`). */
    readonly entry: string;
    /** The module key it sits in, when it sits in one. */
    readonly module?: string;
    /** The package that contributes it, on a host's row. */
    readonly from?: string;
  }[];
  /**
   * The environment variables the member's configuration classes declare, own then hosted (ADR 0173 amendment
   * 2026-11-04): names, kinds and rules for `runway env check`, never a value.
   */
  readonly env?: readonly {
    /** The variable or secret name (`STRIPE_SECRET_KEY`). */
    readonly name: string;
    /** `secret` (`@Secret`), `public` (a `VITE_`, `EXPO_PUBLIC_` or `RENDERER_VITE_` name) or `config`. */
    readonly kind: string;
    /** The field type (`string`, `url`, `number`, `boolean`, `enum`, …). */
    readonly type?: string;
    /** An enum's codes. */
    readonly values?: readonly string[];
    /** Whether the field has no default and is not optional. */
    readonly required?: boolean;
    /** The field's validation decorators. */
    readonly rules?: readonly { readonly name: string; readonly options: Json }[];
    /** A secret's refused value prefixes, by runway environment. */
    readonly refuse?: Readonly<Record<string, readonly string[]>>;
    /** The runway environments that need it; every environment when absent. */
    readonly environments?: readonly string[];
    /** The config key and class, and the schema field, that declare it. */
    readonly config: string;
    readonly class: string;
    readonly field: string;
    /** The package that contributes it, on a host's row. */
    readonly from?: string;
  }[];
  /**
   * A producer's cross-app relay facts, by environment (ADR 0511 decisions 11 to 15, amendment of 2026-11-02): the
   * public keys a consumer's inbox verifies its deliveries with, current first, and the consumers it delivers to (no
   * origins); absent for a service that delivers no event to another app.
   */
  readonly relay?: {
    readonly keys: Readonly<
      Record<string, readonly { readonly id: string; readonly publicKey: string }[]>
    >;
    readonly subscribers: Readonly<
      Record<string, readonly { readonly member: string; readonly events: readonly string[] }[]>
    >;
  };
  /**
   * A service's Encore resources with their locked names (STA-2933): the service, its database, topics,
   * subscriptions, CronJobs, cache cluster and keyspaces, buckets and secrets, and the root of its derived paths when it adopts one.
   */
  readonly encore?: {
    readonly paths?: { readonly prefix: string };
    readonly resources: readonly EncoreResource[];
  };
  /**
   * What the member deprecates (ADR 0131 decision 4, STA-2836): each `@Deprecated` class or field and each deprecated
   * trait, sorted by name then member; absent when nothing is. A consumer's gen warns when it uses one.
   */
  readonly deprecations?: readonly {
    /** The class's kind code (`action`, `integration_event`, `settings`, ...), `field`, `setting` or `trait`. */
    readonly kind: string;
    /** The class name, or a trait's exported name. */
    readonly name: string;
    /** The deprecated field of the class, for `field` and `setting`. */
    readonly member?: string;
    /** The module key it sits in. */
    readonly module?: string;
    /** The locked identity, when the kind has one (an action key, an event wire name, a trait code). */
    readonly identity?: string;
    readonly since: string;
    readonly sunset: string;
    readonly replacement?: string;
  }[];
  /** JSON Schemas of the member's shapes, by module-qualified name. */
  readonly schemas?: Json;
  /** The sections other targets add (`ui`, `settings`, `migrations`, `infra`, …). */
  readonly [section: string]: unknown;
};
