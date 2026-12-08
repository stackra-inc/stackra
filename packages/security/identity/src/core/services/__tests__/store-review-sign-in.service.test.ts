/**
 * Stackra file contract:
 * Purpose: unit tests of `StoreReviewSignInService` (STA-3694): the review address with its code passes; a wrong code,
 *          another address, the feature off and a missing or malformed code all give the same generic refusal (the
 *          path fails closed); the review address's checks are limited per minute and per day across every network
 *          address; every check is audited with no address or code in it; and the address test ignores case and
 *          spaces.
 * Boundary: test only; the code comes from a stub secret store, the memory rate-limit store, a list audit trail.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3694.
 */
import { MemoryRateLimitStoreDriver } from "@stackra/actions";
import { AuditTrail } from "@stackra/actions/contracts";
import type { AuditEntry } from "@stackra/actions/contracts";
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { Clock, Logger } from "@stackra/contracts";
import { RateLimitedError } from "@stackra/errors";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { StoreReviewSignInConfig } from "#config/store-review-sign-in.config";
import { STORE_REVIEW_SIGN_IN_AUDIT_KEY } from "#core/constants/store-review-sign-in-audit-key.constant";
import { StoreReviewSignInRefusedError } from "#core/errors/store-review-sign-in-refused.error";
import { StoreReviewSignInService } from "#core/services/store-review-sign-in.service";

/** A clock the test moves. */
class MovableClockDriver extends Driver(Clock) {
  at = new Date("2026-12-08T09:00:00Z");

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that keeps every line. */
class LinesLoggerDriver extends Driver(Logger) {
  readonly lines: { level: string; event: string; fields: Record<string, unknown> }[] = [];

  debug(): void {}

  info(): void {}

  warn(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "warn", event, fields });
  }

  error(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ level: "error", event, fields });
  }
}

/** An audit trail that keeps its entries. */
class ListAuditTrailDriver extends Driver(AuditTrail) {
  readonly entries: AuditEntry[] = [];

  async record(entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
  }
}

/** The error `check` throws, or `undefined` when it passed. */
async function errorOf(check: Promise<void>): Promise<unknown> {
  try {
    await check;
    return undefined;
  } catch (error) {
    return error;
  }
}

const REVIEW = "review@acme.example";
const CODE = "482913";

describe("StoreReviewSignInService", () => {
  let clock: MovableClockDriver;
  let logger: LinesLoggerDriver;
  let audit: ListAuditTrailDriver;

  /** A service with `address` set and the secret store answering `code` (or nothing). */
  function serviceWith(address: string, code?: string, values: Record<string, unknown> = {}) {
    const secrets = new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "IDENTITY_STORE_REVIEW_CODE" ? code : undefined;
      }
    })();
    return new StoreReviewSignInService(
      buildConfig(StoreReviewSignInConfig, { values: { address, ...values }, secrets }),
      new MemoryRateLimitStoreDriver(),
      audit,
      logger,
      clock,
    );
  }

  beforeEach(() => {
    clock = new MovableClockDriver();
    logger = new LinesLoggerDriver();
    audit = new ListAuditTrailDriver();
  });

  it("ships off: no address and no code", () => {
    const config = buildConfig(StoreReviewSignInConfig);
    expect({ address: config.address, code: config.code }).toEqual({ address: "", code: "" });
    expect(serviceWith("").isReviewAddress(REVIEW)).toBe(false);
  });

  it("knows the review address without regard to case or spaces, and no other", () => {
    const review = serviceWith(REVIEW, CODE);
    expect(review.isReviewAddress("  Review@ACME.example ")).toBe(true);
    expect(review.isReviewAddress("someone@acme.example")).toBe(false);
    expect(review.isReviewAddress(undefined)).toBe(false);
  });

  it("passes the review address with its code and audits the success", async () => {
    await expect(serviceWith(REVIEW, CODE).verify(REVIEW, ` ${CODE} `)).resolves.toBeUndefined();
    expect(audit.entries).toHaveLength(1);
    expect(audit.entries[0]).toMatchObject({
      call: { key: STORE_REVIEW_SIGN_IN_AUDIT_KEY, actor: { kind: "anonymous" }, area: "public" },
      outcome: "ok",
      fields: { storeReview: true },
    });
  });

  it("gives a wrong code, another address and a missing code the same refusal", async () => {
    const wrongCode = await errorOf(serviceWith(REVIEW, CODE).verify(REVIEW, "000000"));
    const otherAddress = await errorOf(
      serviceWith(REVIEW, CODE).verify("someone@acme.example", CODE),
    );
    const missingCode = await errorOf(serviceWith(REVIEW).verify(REVIEW, CODE));
    const featureOff = await errorOf(serviceWith("", CODE).verify(REVIEW, CODE));
    const malformed = await errorOf(serviceWith(REVIEW, "12ab").verify(REVIEW, "12ab"));
    const refusals = [wrongCode, otherAddress, missingCode, featureOff, malformed];
    for (const refusal of refusals) expect(refusal).toBeInstanceOf(StoreReviewSignInRefusedError);
    const shapes = refusals.map((refusal) => {
      const error = refusal as StoreReviewSignInRefusedError;
      return JSON.stringify({ code: error.code, message: error.message, kind: error.kind });
    });
    expect(new Set(shapes).size).toBe(1);
    expect(audit.entries.map((entry) => [entry.outcome, entry.code])).toEqual([
      ["refused", "store_review_sign_in_wrong_code"],
      ["refused", "store_review_sign_in_other_address"],
      ["refused", "store_review_sign_in_code_not_ready"],
      ["refused", "store_review_sign_in_feature_off"],
      ["refused", "store_review_sign_in_code_not_ready"],
    ]);
  });

  it("logs a missing code at error level so the owner learns the reviewers are locked out", async () => {
    await errorOf(serviceWith(REVIEW).verify(REVIEW, CODE));
    expect(logger.lines[0]).toEqual({
      level: "error",
      event: "identity_store_review_sign_in_code_not_ready",
      fields: { codeLength: 6 },
    });
  });

  it("limits the review address's checks across every network address together", async () => {
    const review = serviceWith(REVIEW, CODE, { checksPerMinute: 2 });
    await errorOf(review.verify(REVIEW, "111111"));
    await errorOf(review.verify(REVIEW, "222222"));
    // the right code is refused too while the minute's checks are spent, so guessing cannot race the limit
    await expect(errorOf(review.verify(REVIEW, CODE))).resolves.toBeInstanceOf(RateLimitedError);
    clock.at = new Date(clock.at.getTime() + 60_000);
    await expect(review.verify(REVIEW, CODE)).resolves.toBeUndefined();
  });

  it("caps the review address's checks per day, so the fixed code cannot be guessed over months", async () => {
    const review = serviceWith(REVIEW, CODE, { checksPerMinute: 60, checksPerDay: 3 });
    for (const guess of ["111111", "222222", "333333"]) await errorOf(review.verify(REVIEW, guess));
    // a minute later the minute's checks are back, the day's are not
    clock.at = new Date(clock.at.getTime() + 60_000);
    await expect(errorOf(review.verify(REVIEW, CODE))).resolves.toBeInstanceOf(RateLimitedError);
    // a day later they are
    clock.at = new Date(clock.at.getTime() + 86_400_000);
    await expect(review.verify(REVIEW, CODE)).resolves.toBeUndefined();
  });

  it("never writes the address or a code into an audit entry or a log line", async () => {
    const review = serviceWith(REVIEW, CODE);
    await errorOf(review.verify(REVIEW, "999999"));
    await review.verify(REVIEW, CODE);
    const written = JSON.stringify([audit.entries, logger.lines]);
    expect(written).not.toContain(REVIEW);
    expect(written).not.toContain(CODE);
    expect(written).not.toContain("999999");
  });
});
