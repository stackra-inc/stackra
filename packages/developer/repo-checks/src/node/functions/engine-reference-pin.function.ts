/**
 * Stackra file contract:
 * Purpose: `engineReferencePin(rootPackageJson, workspaceYaml)`, the one resolver of the engine version a repository
 *          pins, shared by `stackra validate --repository` (through `encoreReferenceVersion`), `stackra encore:prepare`
 *          and the CLI's engine pin check. Order: the root package.json's neutral `stackra.engine`, then the older
 *          `stackra.encore` (still read for release 0.34.0, deprecated), then the default catalog's `encore.dev`
 *          (`catalogEncoreVersion`). It says which source it came from, so a caller can warn about the old key.
 * Boundary: pure; parses the text it is given. Both keys set to different versions is refused with both values
 *           named, so `encore:prepare` and `validate` can never pin a service to two different versions.
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09); STA-3270 (the engine leaves the surface: the
 *                     neutral key, the old one read for one release).
 */
import { catalogEncoreVersion } from "#node/functions/catalog-encore-version.function";

/**
 * The repository's engine pin and where it came from, or undefined when nothing names one.
 *
 * @param rootPackageJson - the root package.json's text; undefined when the file is missing.
 * @param workspaceYaml - `pnpm-workspace.yaml`'s text; undefined when the file is missing.
 * @throws Error when `stackra.engine` and `stackra.encore` are both set and differ, naming both values.
 * @example
 * engineReferencePin('{ "stackra": { "engine": "1.58.10" } }', undefined);
 * // { version: "1.58.10", source: "stackra.engine" }
 */
export function engineReferencePin(
  rootPackageJson: string | undefined,
  workspaceYaml: string | undefined,
):
  | { readonly version: string; readonly source: "stackra.engine" | "stackra.encore" | "catalog" }
  | undefined {
  const root = JSON.parse(rootPackageJson ?? "{}") as {
    readonly stackra?: { readonly engine?: unknown; readonly encore?: unknown };
  };
  const engine = typeof root.stackra?.engine === "string" ? root.stackra.engine : undefined;
  const encore = typeof root.stackra?.encore === "string" ? root.stackra.encore : undefined;
  // Two keys that disagree would make one command write what the other refuses; name both and let the owner pick.
  if (engine !== undefined && encore !== undefined && engine !== encore)
    throw new Error(
      `the root package.json sets stackra.engine to ${engine} and stackra.encore to ${encore}: ` +
        "keep stackra.engine only (stackra.encore is the deprecated spelling)",
    );
  if (engine !== undefined) return { version: engine, source: "stackra.engine" };
  if (encore !== undefined) return { version: encore, source: "stackra.encore" };
  const catalog = catalogEncoreVersion(workspaceYaml);
  return catalog === undefined ? undefined : { version: catalog, source: "catalog" };
}
