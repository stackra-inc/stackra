/**
 * Stackra file contract:
 * Purpose: unit tests of `secretsFileOf` (STA-3273): the proof's four names with test values give the golden secrets
 *          file (header, order, single quotes); names not asked for are ignored; and each refusal (a missing value, a
 *          value with a line break or a quote, a weak database password) returns no text and never echoes a value.
 * Boundary: test only; pure input; every value is an obvious test value.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; the 2026-12-04 loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { goldenBody } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { secretsFileOf } from "#core/functions/secrets-file-of.function";

/** The proof's names, in the plan's order. */
const NAMES = [
  "STACKRA_DB_ADMIN_PASSWORD",
  "STACKRA_DB_APP_PASSWORD",
  "STACKRA_DB_MIGRATOR_PASSWORD",
  "STACKRA_AUTH_SIGNING_KEY",
];

/** An obvious test value for `name`. */
const value = (name: string): string => `test-value-for-${name.toLowerCase().replaceAll("_", "-")}`;

/** A test value for every name. */
const VALUES = Object.fromEntries(NAMES.map((name) => [name, value(name)]));

describe("secretsFileOf", () => {
  it("writes the golden secrets file, in the plan's order", () => {
    const file = secretsFileOf(NAMES, { ...VALUES, UNRELATED: "ignored" });
    expect(file.issues).toEqual([]);
    expect(file.content).toBe(goldenBody("compose-secrets.fixture.txt"));
  });

  it("refuses a missing value, an unsafe value and a weak database password, naming only the secret", () => {
    const file = secretsFileOf(NAMES, {
      STACKRA_DB_ADMIN_PASSWORD: "short",
      STACKRA_DB_APP_PASSWORD: "has'apostrophe-and-is-long-enough",
      STACKRA_AUTH_SIGNING_KEY: "line\nbreak",
    });
    expect(file.content).toBeUndefined();
    expect(file.issues.map((issue) => issue.code)).toEqual([
      "compose_secret_weak",
      "compose_secret_invalid",
      "compose_secret_missing",
      "compose_secret_invalid",
    ]);
    const messages = file.issues.map((issue) => issue.message).join("\n");
    expect(messages).not.toContain("short");
    expect(messages).not.toContain("apostrophe");
    expect(messages).toContain("STACKRA_DB_MIGRATOR_PASSWORD: no value");
  });

  it("lets a member secret be short, since only database passwords have a length rule", () => {
    expect(
      secretsFileOf(["STACKRA_AUTH_SIGNING_KEY"], { STACKRA_AUTH_SIGNING_KEY: "k" }).issues,
    ).toEqual([]);
  });
});
