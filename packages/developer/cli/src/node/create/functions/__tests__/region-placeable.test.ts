/**
 * Stackra file contract:
 * Purpose: hold `regionPlaceable` to `placeRegion`: a root runway whose staging and production are still commented
 *          out (the starter's minimal profile) has nothing to place, and placing leaves its content as it was; each
 *          key `placeRegion` edits makes the runway placeable, and placing then changes it (STA-3462, R6).
 * Boundary: pure functions on in-memory text; runs no command.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0515 (decision 3); ADR 0524 (amendment 2026-11-27); STA-3462.
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { placeRegion } from "#node/create/functions/place-region.function";
import { regionPlaceable } from "#node/create/functions/region-placeable.function";

/** The minimal starter's root runway, cut to its shape: dev and preview live, staging and production commented. */
const MINIMAL = `version: 3
project: min
product:
  key: min
environments:
  dev:
    infra:
      gateway:
        port: 4000
  preview:
    tier: staging
    # Uncomment when this app ships.
    #   staging:
    #     region: <me, eu or ksa>
edge:
  proxy: all
`;

/** A region `resolveRegion` would give for `us-east-1`. */
const US_EAST = { key: "us-east-1", cloud: "aws", location: "us-east-1" } as const;

/** Whether placing `US_EAST` changes the parsed document. */
const placingChanges = (source: string): boolean =>
  JSON.stringify(parse(placeRegion(source, US_EAST))) !== JSON.stringify(parse(source));

describe(regionPlaceable, () => {
  /** The minimal profile: nothing to place, so `create` must not ask or claim a region. */
  it("finds nothing to place while staging and production are commented out", () => {
    expect(regionPlaceable(MINIMAL)).toBe(false);
    expect(placingChanges(MINIMAL)).toBe(false);
  });

  /** Every key `placeRegion` writes makes the runway placeable, and placing then changes it. */
  it.each([
    ["a staging block", MINIMAL.replace("edge:", "  staging:\n    tier: staging\nedge:")],
    ["a production block", MINIMAL.replace("edge:", "  production:\n    tier: launch\nedge:")],
    ["an environment's region", MINIMAL.replace("    tier: staging\n", "    region: me\n")],
    ["an environment's regions", MINIMAL.replace("    tier: staging\n", "    regions: [me]\n")],
    [
      "a dedicated deployment's regions",
      MINIMAL.replace(
        "    tier: staging\n",
        "    dedicated:\n      acme:\n        regions: [me]\n",
      ),
    ],
    ["the root regions", `${MINIMAL}regions:\n  me:\n    cloud: aws\n    location: me-central-1\n`],
    ["targets.encore-cloud.cloud", `${MINIMAL}targets:\n  encore-cloud:\n    cloud: gcp\n`],
    ["providers.aws.region", `${MINIMAL}providers:\n  aws:\n    region: me-central-1\n`],
  ])("places a runway with %s", (_, source) => {
    expect(regionPlaceable(source)).toBe(true);
    expect(placingChanges(source)).toBe(true);
  });
});
