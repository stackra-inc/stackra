/**
 * Stackra file contract:
 * Purpose: unit tests of `checkDevOnlyDefaults`: a `memory` or `ephemeral` zod default is a finding unless a
 *          `refuseDevOnly(...)` call in the same file names its field, or the allow-list holds `<path>#<field>` or
 *          `<path>#*`; other defaults, comment lines and a field named only outside the call are handled as the rule
 *          says; and the shipped allow-list gives every entry a reason (STA-3944).
 * Boundary: test only; pure functions, no disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0541 (amendment of 2026-12-09); STA-3944.
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { DEV_ONLY_DEFAULTS_ALLOWED } from "#node/constants/dev-only-defaults-allowed.constant";
import { DEV_ONLY_DEFAULTS_BASELINE } from "#node/constants/dev-only-defaults-baseline.constant";
import { checkDevOnlyDefaults } from "#node/functions/check-dev-only-defaults.function";

/** A double quote, kept out of the call-shaped strings below. */
const Q = '"';

/** The finding for `field` on `line` of `x.ts`. */
const finding = (line: number, field: string, value = "memory"): string =>
  `x.ts:${line}: \`${field}\` defaults to ${value}, which a deployed environment must refuse: name it in ` +
  "`refuseDevOnly` of @stackra/config, or add it to DEV_ONLY_DEFAULTS_ALLOWED with the reason (ADR 0541)";

test("checkDevOnlyDefaults: flags a memory or ephemeral default nothing refuses", () => {
  const src = [
    "export const X = z.object({",
    `  store: z.enum(DRIVERS).default(${Q}memory${Q}),`,
    "  signer: z",
    "    .string()",
    "    .default('ephemeral'),",
    `  mode: z.enum(MODES).default(${Q}local${Q}),`,
    "});",
  ].join("\n");
  assert.deepEqual(checkDevOnlyDefaults("x.ts", src), [
    finding(2, "store"),
    finding(5, "signer", "ephemeral"),
  ]);
});

test("checkDevOnlyDefaults: accepts a field a refuseDevOnly call names, and only that field", () => {
  const src = [
    "export const X = z",
    "  .object({",
    `    store: z.enum(DRIVERS).default(${Q}memory${Q}),`,
    `    floors: z.enum(FLOORS).default(${Q}memory${Q}),`,
    "    environment: RUNNING_ENVIRONMENT_SCHEMA,",
    "  })",
    "  .superRefine(",
    `    refuseDevOnly(${Q}demo${Q}, {`,
    `      store: { why: ${Q}keeps (rows) in one process${Q}, select: ${Q}postgres${Q} },`,
    "    }),",
    "  );",
    "// floors: named here, outside the call, which does not count",
  ].join("\n");
  assert.deepEqual(checkDevOnlyDefaults("x.ts", src), [finding(4, "floors")]);
});

test("checkDevOnlyDefaults: an allow-list entry for the field or the whole file silences it", () => {
  const src = [
    `  a: z.string().default(${Q}memory${Q}),`,
    `  b: z.string().default(${Q}memory${Q}),`,
  ].join("\n");
  assert.deepEqual(checkDevOnlyDefaults("x.ts", src, new Set(["x.ts#a"])), [finding(2, "b")]);
  assert.deepEqual(checkDevOnlyDefaults("x.ts", src, new Set(["x.ts#*"])), []);
});

test("checkDevOnlyDefaults: skips comment lines", () => {
  const src = [
    ` * driver: z.enum(D).default(${Q}memory${Q}) in an example`,
    `// x: y.default(${Q}memory${Q})`,
  ].join("\n");
  assert.deepEqual(checkDevOnlyDefaults("x.ts", src), []);
});

test("DEV_ONLY_DEFAULTS_ALLOWED: every entry is a `<path>#<field>` key with a reason", () => {
  for (const [key, reason] of Object.entries(DEV_ONLY_DEFAULTS_ALLOWED)) {
    assert.match(key, /^[\w./-]+\.ts#(?:[A-Za-z_$][\w$]*|\*)$/);
    assert.ok(reason.length > 40, `${key} needs a reason a reviewer can check`);
  }
});

test("DEV_ONLY_DEFAULTS_BASELINE: never overlaps the reviewed allow-list", () => {
  for (const key of DEV_ONLY_DEFAULTS_BASELINE)
    assert.equal(Object.hasOwn(DEV_ONLY_DEFAULTS_ALLOWED, key), false, key);
});
