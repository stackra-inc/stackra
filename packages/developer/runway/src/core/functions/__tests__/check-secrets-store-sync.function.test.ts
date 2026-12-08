/**
 * Stackra file contract:
 * Purpose: unit tests of `checkSecretsStoreSync` and `secretsStoreSyncLines`, the vault to Secrets Store sync
 *          preflight (STA-3698): a trailing dot, an upper-case name and a hyphen are each named as invalid, a required
 *          secret the vault lacks is named with the member and binding that need it, a clean vault passes, and no
 *          line ever carries anything but a name.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); STA-3698.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkSecretsStoreSync } from "#core/functions/check-secrets-store-sync.function";
import { secretsStoreSyncLines } from "#core/functions/secrets-store-sync-lines.function";

/** The two store secrets the Tanel platform binds. */
const REQUIRED = [
  { member: "platform", binding: "OPS_STAFF_EMAILS", name: "agentic_ops_staff_emails" },
  { member: "platform", binding: "REVIEW_SIGNIN_CODE", name: "agentic_review_signin_code" },
] as const;

describe(checkSecretsStoreSync, () => {
  /** A vault that holds every required name, each valid, passes with nothing to say. */
  it("passes a vault that holds every required secret under a valid name", () => {
    const report = checkSecretsStoreSync({
      required: REQUIRED,
      vault: ["agentic_ops_staff_emails", "agentic_review_signin_code", "agentic_extra_1"],
    });
    expect(report).toEqual({ ok: true, invalid: [], missing: [] });
    expect(secretsStoreSyncLines(report)).toEqual([]);
  });

  /** The launch fault: a trailing dot. The name is quoted so the dot is visible in the log. */
  it("names a vault secret with a trailing dot", () => {
    const report = checkSecretsStoreSync({
      required: [],
      vault: ["agentic_ops_staff_emails."],
    });
    expect(report.ok).toBe(false);
    expect(report.invalid).toEqual(["agentic_ops_staff_emails."]);
    expect(secretsStoreSyncLines(report)).toEqual([
      'invalid name "agentic_ops_staff_emails.": lower-case letters, digits and underscores only (^[a-z0-9_]+$); rename it in the vault',
    ]);
  });

  /** An upper-case letter and a hyphen break the rule too; each bad name is listed once, sorted. */
  it("names an upper-case and a hyphenated name, each once", () => {
    const report = checkSecretsStoreSync({
      required: [{ member: "api", binding: "NOTES_KEY", name: "Notes_Key" }],
      vault: ["Notes_Key", "notes-key", "fine_name"],
    });
    expect(report.invalid).toEqual(["Notes_Key", "notes-key"]);
    expect(report.missing).toEqual([]);
  });

  /** The other launch fault: a required secret absent from the vault, named with who binds it. */
  it("names a required secret the vault does not hold, with its member and binding", () => {
    const report = checkSecretsStoreSync({
      required: REQUIRED,
      vault: ["agentic_ops_staff_emails"],
    });
    expect(report.ok).toBe(false);
    expect(report.missing).toEqual([REQUIRED[1]]);
    expect(secretsStoreSyncLines(report)).toEqual([
      "missing agentic_review_signin_code: platform binds it as REVIEW_SIGNIN_CODE, and the vault does not hold it; add it to the vault",
    ]);
  });

  /** Both faults together are all reported, invalid names first, so one run lists every fix. */
  it("reports every invalid and every missing name in one run", () => {
    const report = checkSecretsStoreSync({
      required: REQUIRED,
      vault: ["agentic_ops_staff_emails.", "AGENTIC_REVIEW_SIGNIN_CODE"],
    });
    const lines = secretsStoreSyncLines(report);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('"AGENTIC_REVIEW_SIGNIN_CODE"');
    expect(lines[1]).toContain('"agentic_ops_staff_emails."');
    expect(lines[2]).toMatch(/^missing agentic_ops_staff_emails:/);
    expect(lines[3]).toMatch(/^missing agentic_review_signin_code:/);
  });
});
