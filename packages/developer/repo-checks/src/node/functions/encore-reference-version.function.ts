/**
 * Stackra file contract:
 * Purpose: `encoreReferenceVersion(rootPackageJson, workspaceYaml)`, the `encore.dev` version a service pins
 *          literally: the version `engineReferencePin` resolves (the root package.json's `stackra.engine`, else the
 *          deprecated `stackra.encore`, else the default catalog's `encore.dev`).
 * Boundary: pure. A repository whose services pin the literal and nothing references `catalog:` for `encore.dev` keeps
 *           the reference in the root package.json, so no catalog entry sits unused (knip, rule-gap B-10); a
 *           repository that still keeps it in its catalog reads it from there. Two root keys that disagree are refused
 *           (`engineReferencePin` throws, naming both values).
 * Runtime: node
 * Governing contract: ADR 0091 (decision 2, amendment of 2026-11-09); STA-3270.
 */
import { engineReferencePin } from "#node/functions/engine-reference-pin.function";

/**
 * The reference `encore.dev` version, or undefined when nothing names one.
 *
 * @param rootPackageJson - the root package.json's text; undefined when the file is missing.
 * @param workspaceYaml - `pnpm-workspace.yaml`'s text; undefined when the file is missing.
 * @throws Error when `stackra.engine` and `stackra.encore` are both set and differ.
 * @example
 * encoreReferenceVersion('{ "stackra": { "engine": "1.58.10" } }', undefined); // "1.58.10"
 */
export function encoreReferenceVersion(
  rootPackageJson: string | undefined,
  workspaceYaml: string | undefined,
): string | undefined {
  return engineReferencePin(rootPackageJson, workspaceYaml)?.version;
}
