/**
 * Stackra file contract:
 * Purpose: `regionPlaceable(source)`, whether `placeRegion` has anything to place in a root runway: a `staging` or
 *          `production` environment, an environment that names a `region` or a `regions` deploy list (its own or a
 *          dedicated deployment's), the root `regions`, `targets.encore-cloud.cloud` or `providers.aws.region`. The
 *          starter's minimal profile keeps staging and production commented out, so it has none of these: `create`
 *          then asks no region question and warns on an explicit `--region` (STA-3462, R6).
 * Boundary: pure; text in, a boolean out. It reads the same keys `placeRegion` edits, and its test holds the two
 *           together (placing changes the document exactly when this says true).
 * Runtime: node
 * Governing contract: ADR 0515 (decision 3: create asks); ADR 0524 (amendment 2026-11-27, STA-2896); STA-3462.
 */
import { isMap, isScalar, isSeq, parseDocument, type Pair } from "yaml";

/** The environments a product must place in a region (`checkEnvironmentRegion`), as `placeRegion` names them. */
const PLACED: ReadonlySet<string> = new Set(["staging", "production"]);

/** A map pair's key as text. */
const keyOf = (pair: Pair): string => String(isScalar(pair.key) ? pair.key.value : pair.key);

/** Whether one environment block holds something `placeRegion` edits: a `region`, or a `regions` list. */
function environmentPlaces(environment: unknown): boolean {
  if (!isMap(environment)) return false;
  if (environment.has("region") || isSeq(environment.get("regions", true))) return true;
  const dedicated = environment.get("dedicated", true);
  return (
    isMap(dedicated) &&
    dedicated.items.some(
      ({ value: deployment }) => isMap(deployment) && isSeq(deployment.get("regions", true)),
    )
  );
}

/**
 * Whether placing a region would change `source`.
 *
 * @param source - the root runway's YAML text.
 * @returns true when the runway has a key `placeRegion` writes.
 * @example
 * regionPlaceable("environments:\n  dev: {}\n"); // false: staging and production are not written yet
 * regionPlaceable("environments:\n  staging:\n    tier: staging\n"); // true
 */
export function regionPlaceable(source: string): boolean {
  const document = parseDocument(source);
  const environments = document.get("environments");
  if (
    isMap(environments) &&
    environments.items.some(
      (pair) => (PLACED.has(keyOf(pair)) && isMap(pair.value)) || environmentPlaces(pair.value),
    )
  )
    return true;
  return (
    document.has("regions") ||
    document.hasIn(["targets", "encore-cloud", "cloud"]) ||
    document.hasIn(["providers", "aws", "region"])
  );
}
