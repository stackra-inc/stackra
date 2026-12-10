/**
 * Stackra file contract:
 * Purpose: unit tests of `checkLogRetention` (STA-3956): a runway file with no observability block, or one that omits
 *          the retention, passes on infra-observability's defaults; `hotDays` under 30 or `coldMonths` under 13 is a
 *          finding naming the field and ADR 0184; a reviewed file in the allow-list passes until it meets the floor,
 *          then is a finding to drop it; a file that does not parse is left to the schema check; and core's own root
 *          runway and allow-list agree.
 * Boundary: test only; pure function over strings, plus one read of core's root runway.yaml.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0184 (decision 5; amendment of 9 Dec 2026, STA-3956).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { test } from "@stackra/testing";

import { LOG_RETENTION_ALLOWED } from "#node/constants/log-retention-allowed.constant";
import { checkLogRetention } from "#node/functions/check-log-retention.function";

/** A root runway with the given `observability.logs` lines. */
const runway = (logs: string): string =>
  `version: 3\nproject: shop\nobservability:\n  logs:\n${logs}`;

test("passes a file with no observability block, or one that keeps the defaults", () => {
  assert.deepEqual(checkLogRetention("runway.yaml", "version: 3\nproject: shop\n"), []);
  assert.deepEqual(checkLogRetention("runway.yaml", "observability:\n  uptime: []\n"), []);
  assert.deepEqual(
    checkLogRetention("runway.yaml", runway("    hotDays: 30\n    coldMonths: 13\n")),
    [],
  );
});

test("reports retention under ADR 0184's floor, field by field", () => {
  const findings = checkLogRetention("runway.yaml", runway("    hotDays: 7\n    coldMonths: 0\n"));
  assert.equal(findings.length, 2);
  assert.match(findings[0] ?? "", /hotDays is 7, below 30 days.*ADR 0184/);
  assert.match(findings[1] ?? "", /coldMonths is 0, below 13 months/);
});

test("lets a reviewed file keep less, and asks to drop it once it meets the floor", () => {
  const allowed = { "runway.yaml": "no archive store yet" };
  assert.deepEqual(checkLogRetention("runway.yaml", runway("    coldMonths: 0\n"), allowed), []);
  assert.match(
    checkLogRetention("runway.yaml", runway("    coldMonths: 13\n"), allowed)[0] ?? "",
    /drop it from LOG_RETENTION_ALLOWED/,
  );
});

test("leaves a file that does not parse to the runway schema check", () => {
  assert.deepEqual(checkLogRetention("runway.yaml", "observability: [unclosed"), []);
});

test("holds core's own root runway: below the floor only as a reviewed entry with its reason", () => {
  const text = readFileSync(new URL("../../../../../../../runway.yaml", import.meta.url), "utf8");
  assert.deepEqual(checkLogRetention("runway.yaml", text, LOG_RETENTION_ALLOWED), []);
  for (const reason of Object.values(LOG_RETENTION_ALLOWED)) assert.ok(reason.length > 40);
});
