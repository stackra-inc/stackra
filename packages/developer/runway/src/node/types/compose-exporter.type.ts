/**
 * Stackra file contract:
 * Purpose: `ComposeExporter`, the build step the Compose target ships from (STA-3273): writes the clean build folder
 *          `.stackra/build/<group>/` of the given service members and answers the folder and its refusals. Gen's
 *          `experimentalExportBuildFolder` (from `@stackra/gen/node`) has this shape; the CLI hands it to
 *          `ComposeProviderDriver` and to `stackra runway compose export`.
 * Boundary: type only. Runway never imports gen (gen reads Runway's files, so the import would be a cycle): whoever
 *           builds the provider passes the exporter in (ADR 0352: gen is Runway's build step).
 * Runtime: node
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0091 (amendments of 2026-12-05); STA-3273.
 */

/** Writes one build folder of the given members, or refuses and writes nothing. */
export type ComposeExporter = (
  repositoryRoot: string,
  memberRoots: readonly string[],
) => {
  /** The build folder, relative to the repository root (`.stackra/build/app`). */
  readonly folder: string;
  /** The refusals; when there is one, nothing was written. */
  readonly errors: readonly { readonly code: string; readonly message: string }[];
};
