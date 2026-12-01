/**
 * Stackra file contract:
 * Purpose: `MemberFacts`, what discovery knows about a member before it reads a class: its root, key, package name
 *          and version, layout, its dependencies (runtime ones apart, STA-1309) and the facts of its
 *          `stackra.config.ts` call (`area`, `targets`, `encore.endpoints` and the adopted Encore names).
 * Boundary: a type only; read from package.json, the folder and the `define*` call's syntax tree, never by running
 *           `stackra.config.ts`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20, 2026-10-23 item 14: the member key is the folder name); ADR 0295
 *                     (decision 1: `stackra.config.ts` is static data).
 */
import type { MemberIR } from "#core/types/member-ir.type";

/** The facts of one member. */
export interface MemberFacts {
  /** The absolute member root (the folder that holds package.json). */
  readonly root: string;

  /** The member key: the folder name in snake_case. */
  readonly member: string;

  /** The package name. */
  readonly package: string;

  /** The package version. */
  readonly version: string;

  /** Where the member sits. */
  readonly layout: MemberIR["layout"];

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

  /** The `encore` adopted names of `defineService`, as static data (STA-2933). */
  readonly encore?: MemberIR["encore"];

  /** The source text of a service's `encore` value that is not an inline object, refused downstream (STA-2933). */
  readonly encoreNotInline?: string;

  /** Why a service's `defineService` argument is not static data gen can read, refused downstream (STA-2933). */
  readonly serviceDefinitionNotStatic?: string;

  /** The dependency package names, in package.json order (dependencies, then devDependencies). */
  readonly dependencies: readonly string[];

  /**
   * The runtime dependency names alone (package.json `dependencies`, in order), when the member has any: the packages
   * whose lang catalogues reach the runtime, so the only ones `#stackra/i18n` merges and loads (STA-1309).
   */
  readonly runtimeDependencies?: readonly string[];

  /** The version specifier of the member's first `@stackra/*` dependency (`workspace:*`, `catalog:stackra`), if any. */
  readonly stackraSpecifier?: string;
}
