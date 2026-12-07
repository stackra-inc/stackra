/**
 * Stackra file contract:
 * Purpose: `RunwayApi`, the names of the built `@stackra/runway` entry the runway-file check calls. The check
 *          loads that entry at run time, so this structural type stands in for an import of the package.
 * Boundary: type only; `checkRunwayFiles` receives a value of it, so tests pass a fake.
 * Runtime: node
 * Governing contract: ADR 0296 (runway files are checked against their kind's schema; amendment 2026-11-26: a
 *                     runway `config` block never sets a field only the runtime may set, STA-2844); ADR 0542
 *                     (decision 2: a service member's own destination).
 */
import type { RuntimeOnlyFieldShape } from "#node/types/runtime-only-field-shape.type";

/** The `@stackra/runway` functions the runway-file check uses. */
export type RunwayApi = {
  /** Parses one runway document as `kind`; throws `RunwayInvalidError` with its issues. */
  readonly parseRunway: (kind: string, document: unknown, file: string) => unknown;

  /** The error `parseRunway` throws for a document that breaks the schema. */
  readonly RunwayInvalidError: new (...args: never[]) => Error & {
    /** Each schema issue: the document path and its message. */
    readonly issues: readonly { readonly path: string; readonly message: string }[];
  };

  /** The placement problems of a parsed root runway against the service member keys. */
  readonly checkPlacement: (
    root: unknown,
    services: readonly string[],
  ) => readonly { readonly code: string; readonly message: string }[];

  /** The destinations and target blocks of a parsed root runway that no driver serves (absent before 0.10). */
  readonly checkDestinations?: (
    root: unknown,
  ) => readonly { readonly path: string; readonly message: string }[];

  /** A product root runway's staging or production that names no `region` (ADR 0524; absent before 0.11). */
  readonly checkEnvironmentRegion?: (
    root: unknown,
  ) => readonly { readonly path: string; readonly message: string }[];

  /** The `requires` entries of a parsed service runway that no driver serves, at their document path. */
  readonly checkRequires: (
    root: unknown,
    service: unknown,
  ) => readonly { readonly path: string; readonly message: string }[];

  /**
   * The deployed environments of a parsed service runway that keep an action store its manifest binds in memory
   * (STA-2798; absent before 0.34).
   */
  readonly checkActionStores?: (
    root: unknown,
    service: unknown,
    manifest: unknown,
  ) => readonly { readonly path: string; readonly message: string }[];

  /**
   * A parsed service runway's own services destinations that no driver serves, or that the root's Workers members do
   * not ship (ADR 0542 decision 2; absent before it).
   */
  readonly checkServiceDestinations?: (
    root: unknown,
    service: unknown,
    member: { readonly key: string; readonly path: string },
  ) => readonly { readonly path: string; readonly message: string }[];

  /** The `config` blocks of a parsed runway that set a runtime-only field (STA-2844; absent before it). */
  readonly checkRuntimeOnlyConfig?: (
    document: unknown,
    fields: readonly RuntimeOnlyFieldShape[],
  ) => readonly { readonly path: string; readonly message: string }[];

  /** The repository's runtime-only fields, from the `./node` entry (STA-2844; absent before it). */
  readonly runtimeOnlyFieldsOf?: (root: string) => readonly RuntimeOnlyFieldShape[];
};
