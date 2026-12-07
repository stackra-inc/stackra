/**
 * Stackra file contract:
 * Purpose: `coreScopedFindings(root, kind, tests, today?)`, the part of `stackra validate --repository` whose rules
 *          depend on where it runs (STA-3462, R4). In the Stackra core repository (`kind` `core`) it is what the gate
 *          always ran: the duplicate exports against core's `ALLOWED` / `PENDING` lists, the architecture map drift
 *          and the test markers against the quarantine list. In an app made by `stackra create` (`kind` `app`) each
 *          rule applies only where it makes sense: the duplicate exports compare the app's own packages with no core
 *          list; the architecture map (core's docs map) is skipped; the test markers are checked once the app keeps
 *          its own review list (`TEST_MARKERS_LIST_FILE`); until then only the list review is skipped, and a committed
 *          `.only` is still a finding, since it needs no list. Each skip is one note line, so the gate says what it
 *          left out instead of failing a fresh app on core's own records.
 * Boundary: reads the workspace through the checks it calls; writes nothing. The notes are returned, not printed.
 * Runtime: node
 * Governing contract: ADR 0305; ADR 0452; ADR 0182 (decision 4); STA-2872; STA-3462.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { architectureMapFindings } from "#node/architecture-map/functions/architecture-map-findings.function";
import { ALLOWED } from "#node/duplicate-exports/constants/allowed.constant";
import { PENDING } from "#node/duplicate-exports/constants/pending.constant";
import { duplicateExportFindings } from "#node/duplicate-exports/functions/duplicate-export-findings.function";
import { TEST_MARKERS_LIST_FILE } from "#node/test-markers/constants/test-markers-list-file.constant";
import { testMarkerFindings } from "#node/test-markers/functions/test-marker-findings.function";
import { testMarkers } from "#node/test-markers/functions/test-markers.function";
import type { CheckoutKind } from "#node/types/checkout-kind.type";
import type { CoreScopedResult } from "#node/types/core-scoped-result.type";
import type { DirFinding } from "#node/types/dir-finding.type";

/** The architecture map is core's docs map; an app has no `apps/docs` map or archify skill to check. */
const MAP_SKIPPED =
  "skipped the architecture map: it is the Stackra core repository's docs map, and an app has none";

/**
 * An app opts into the flaky-test review by keeping the list; until then its skip, gate and quarantine markers are
 * not judged (a committed `.only` still is, see below).
 */
const MARKERS_SKIPPED =
  `skipped the test-marker review: this app has no ${TEST_MARKERS_LIST_FILE}; add it ` +
  "(each skipIf/runIf gate with its reason, each quarantined test with its issue and end date) to check them";

/**
 * The findings of the rules that depend on the workspace kind, and the notes of the ones skipped.
 *
 * @param root - the workspace root.
 * @param kind - `core` or `app`, from `checkoutKind(root)`.
 * @param tests - the repository's test files (`testFiles(root)`), read once by the gate.
 * @param today - the day quarantine end dates compare against; tests pass a fixed one.
 * @example
 * coreScopedFindings(root, "app", testFiles(root)); // { findings: [], skipped: ["skipped the architecture map: ..."] }
 */
export function coreScopedFindings(
  root: string,
  kind: CheckoutKind,
  tests: readonly string[],
  today: Date = new Date(),
): CoreScopedResult {
  if (kind === "core")
    return {
      findings: [
        ...duplicateExportFindings(root, ALLOWED, PENDING, "core"),
        ...architectureMapFindings(root),
        ...testMarkerFindings(root, today, testMarkers(root, tests)),
      ],
      skipped: [],
    };
  const findings: DirFinding[] = [...duplicateExportFindings(root, ALLOWED, PENDING, "app")];
  const skipped: string[] = [MAP_SKIPPED];
  const markers = testMarkers(root, tests);
  // The review list is the app's own once it adds one; then every marker must be on it, as in core.
  if (existsSync(join(root, TEST_MARKERS_LIST_FILE))) {
    findings.push(...testMarkerFindings(root, today, markers));
  } else {
    // A committed `.only` runs one test and silently drops the rest. That finding never depends on the list, so
    // an app without one still gets it: with no list, `testMarkerFindings` reads an empty one and judges these.
    const only = markers.filter((marker) => marker.kind === "only");
    findings.push(...testMarkerFindings(root, today, only));
    skipped.push(MARKERS_SKIPPED);
  }
  return { findings, skipped };
}
