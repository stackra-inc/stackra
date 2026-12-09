/**
 * Stackra file contract:
 * Purpose: unit tests of `FiscalService`: the pack picks the driver per market and channel, a channel with no mandate
 *          seals nothing, an unknown driver is refused, sealing chains and is idempotent, a race is a conflict,
 *          submission runs in order and stops at an unreachable authority (logged, with the backlog's age and the
 *          submit heartbeat set as gauges), a network failure in a real driver stops the run the same way, polling
 *          reads the verdict of submitted records, logs a stop and skips drivers without `poll`, a guest check seals under the pack's check mode, the offline
 *          status reads the pack's window, and the export uses the pack's driver.
 * Boundary: test only; a recording driver, the memory journal, the pack fake, a recording logger and recording
 *           metrics stand in. Pack values are samples.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0364 (decisions 1 to 3).
 */
import { Clock, Logger, Metrics } from "@stackra/contracts";
import type { TraceAttributes } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { CheckDocumentMode } from "#contracts/enums/check-document-mode.enum";
import { FiscalChannel } from "#contracts/enums/fiscal-channel.enum";
import { FiscalRecordStatus } from "#contracts/enums/fiscal-record-status.enum";
import { FiscalDriver } from "#contracts/ports/fiscal-driver.port";
import type { DriverContext } from "#contracts/types/driver-context.type";
import type { FiscalCheck } from "#contracts/types/fiscal-check.type";
import type { FiscalDocument } from "#contracts/types/fiscal-document.type";
import type { FiscalLine } from "#contracts/types/fiscal-line.type";
import type { FiscalMandate } from "#contracts/types/fiscal-mandate.type";
import type { FiscalRecord } from "#contracts/types/fiscal-record.type";
import type { JournalExport } from "#contracts/types/journal-export.type";
import type { SealContext } from "#contracts/types/seal-context.type";
import type { SealedPayload } from "#contracts/types/sealed-payload.type";
import type { SubmissionOutcome } from "#contracts/types/submission-outcome.type";
import { MemoryFiscalJournalDriver } from "#core/drivers/memory-fiscal-journal.driver";
import { PeppolDriver } from "#core/drivers/peppol.driver";
import { FiscalAuthorityUnavailableError } from "#core/errors/fiscal-authority-unavailable.error";
import { FiscalChainConflictError } from "#core/errors/fiscal-chain-conflict.error";
import { FiscalDriverMissingError } from "#core/errors/fiscal-driver-missing.error";
import { FiscalOptionsInvalidError } from "#core/errors/fiscal-options-invalid.error";
import { FiscalService } from "#core/services/fiscal.service";
import { fiscalDocument } from "#testing/fiscal-document.fixture";
import { FiscalPackSourceFake } from "#testing/fiscal-pack-source.fake";
import { FiscalTransportFake } from "#testing/fiscal-transport.fake";

/** A clock the test moves. */
class TestClock extends Clock {
  current = new Date("2026-03-01T10:00:00Z");

  now(): Date {
    return new Date(this.current);
  }
}

/** A logger that keeps every warning. */
class RecordingLogger extends Logger {
  readonly warnings: [string, Readonly<Record<string, unknown>> | undefined][] = [];

  debug(): void {}

  info(): void {}

  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.warnings.push([event, fields]);
  }

  error(): void {}
}

/** Metrics that keep every gauge. */
class RecordingMetrics extends Metrics {
  readonly gauges: [string, number, TraceAttributes | undefined][] = [];

  counter(): void {}

  histogram(): void {}

  gauge(name: string, value: number, attributes?: TraceAttributes): void {
    this.gauges.push([name, value, attributes]);
  }
}

/** A driver that records its calls and answers submissions from a queue. */
class RecordingDriver extends FiscalDriver {
  readonly key: string;

  readonly sealed: SealContext[] = [];

  readonly answers: (SubmissionOutcome | "unavailable")[] = [];

  constructor(key: string) {
    super();
    this.key = key;
  }

  async seal(document: FiscalDocument, context: SealContext): Promise<SealedPayload> {
    this.sealed.push(context);
    return {
      payload: document.number,
      contentType: "text/plain",
      hash: `${this.key}-${context.sequence}`,
      signature: null,
      qr: null,
      marks: {},
      status: FiscalRecordStatus.Sealed,
    };
  }

  async submit(): Promise<SubmissionOutcome> {
    const answer = this.answers.shift() ?? {
      status: FiscalRecordStatus.Accepted,
      authorityReference: null,
      message: null,
      payload: null,
    };
    if (answer === "unavailable")
      throw FiscalAuthorityUnavailableError.create({ driver: this.key, status: 503 });
    return answer;
  }

  async exportJournal(
    records: readonly FiscalRecord[],
    context: DriverContext,
  ): Promise<JournalExport> {
    return {
      fileName: `${context.unitId}.${this.key}`,
      contentType: "text/plain",
      encoding: "utf-8",
      content: String(records.length),
    };
  }
}

const mandate = (driver: string, reportingWindowHours: number | null = null): FiscalMandate => ({
  driver,
  options: { sample: true },
  reportingWindowHours,
  retentionYears: null,
});
const till = { market: "xx", channel: FiscalChannel.Till, unitId: "till_1" } as const;

/** A service over one market whose till channel uses `till-driver` and invoice channel `invoice-driver`. */
const setup = (window: number | null = null) => {
  const tillDriver = new RecordingDriver("till-driver");
  const invoiceDriver = new RecordingDriver("invoice-driver");
  const packs = FiscalPackSourceFake.with({
    xx: { invoice: mandate("invoice-driver"), till: mandate("till-driver", window) },
    yy: { invoice: null, till: null },
  });
  const journal = new MemoryFiscalJournalDriver();
  const clock = new TestClock();
  const logger = new RecordingLogger();
  const metrics = new RecordingMetrics();
  const service = FiscalService.with(
    [tillDriver, invoiceDriver],
    packs,
    journal,
    clock,
    logger,
    metrics,
  );
  return { service, tillDriver, invoiceDriver, packs, journal, clock, logger, metrics };
};

describe("FiscalService#seal", () => {
  it("seals with the driver the pack names for the channel, on the chain", async () => {
    const { service, tillDriver, invoiceDriver } = setup();
    const first = await service.seal(fiscalDocument(), till);
    const second = await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    expect([first?.driver, first?.sequence, first?.previousHash]).toEqual(["till-driver", 1, null]);
    expect([second?.sequence, second?.previousHash]).toEqual([2, "till-driver-1"]);
    expect(tillDriver.sealed[1]?.previous).toEqual(first);
    expect(tillDriver.sealed[0]?.options).toEqual({ sample: true });
    expect(invoiceDriver.sealed).toEqual([]);
    expect(first?.sealedAt).toEqual(new Date("2026-03-01T10:00:00Z"));
  });

  it("hands the driver the unit's own options under the pack's, which win on a shared key", async () => {
    const { service, tillDriver } = setup();
    await service.seal(fiscalDocument(), {
      ...till,
      options: { activityCode: "4620", sample: false },
    });
    expect(tillDriver.sealed[0]?.options).toEqual({ activityCode: "4620", sample: true });
  });

  it("reads the pack on the document's issue date", async () => {
    const { service, packs } = setup();
    await service.seal(fiscalDocument(), till);
    expect(packs.asked).toEqual([{ market: "xx", on: fiscalDocument().issuedAt }]);
  });

  it("returns the stored record when the document was already sealed", async () => {
    const { service, tillDriver } = setup();
    const first = await service.seal(fiscalDocument(), till);
    expect(await service.seal(fiscalDocument(), till)).toBe(first);
    expect(tillDriver.sealed).toHaveLength(1);
  });

  it("seals nothing where the pack asks nothing", async () => {
    const { service } = setup();
    expect(await service.seal(fiscalDocument(), { ...till, market: "yy" })).toBeNull();
    expect(await service.seal(fiscalDocument(), { ...till, market: "zz" })).toBeNull();
  });

  it("refuses a driver the host did not register", async () => {
    const { service, packs } = setup();
    packs.set("xx", { invoice: null, till: mandate("unknown") });
    await expect(service.seal(fiscalDocument(), till)).rejects.toSatisfy(
      (error: unknown) =>
        isRefusal(error, FiscalDriverMissingError) && error.details.driver === "unknown",
    );
  });

  it("refuses a seal that lost the race for its chain position", async () => {
    const { service, journal } = setup();
    const original = journal.append.bind(journal);
    journal.append = async () => false;
    await expect(service.seal(fiscalDocument(), till)).rejects.toSatisfy((error: unknown) =>
      isRefusal(error, FiscalChainConflictError),
    );
    journal.append = original;
  });
});

describe("FiscalService#submitPending", () => {
  it("submits in sequence order and stores each answer", async () => {
    const { service, tillDriver, journal } = setup();
    await service.seal(fiscalDocument(), till);
    await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    tillDriver.answers.push(
      {
        status: FiscalRecordStatus.Accepted,
        authorityReference: "A1",
        message: null,
        payload: "cleared",
      },
      {
        status: FiscalRecordStatus.Rejected,
        authorityReference: null,
        message: "bad",
        payload: null,
      },
    );
    const answered = await service.submitPending(till, 10);
    expect(answered.map((record) => [record.sequence, record.status, record.payload])).toEqual([
      [1, "accepted", "cleared"],
      [2, "rejected", "INV-0002"],
    ]);
    expect(await journal.pending("till_1", 10)).toEqual([]);
    expect(answered[0]?.submittedAt).toEqual(new Date("2026-03-01T10:00:00Z"));
  });

  it("stops at an unreachable authority and keeps the rest sealed", async () => {
    const { service, tillDriver, journal } = setup();
    await service.seal(fiscalDocument(), till);
    await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    tillDriver.answers.push("unavailable");
    expect(await service.submitPending(till, 10)).toEqual([]);
    expect(await journal.pending("till_1", 10)).toHaveLength(2);
  });

  it("logs the stop with the driver, what is left and the code, and never the payload", async () => {
    const { service, tillDriver, logger } = setup();
    await service.seal(fiscalDocument(), till);
    await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    await service.seal(fiscalDocument({ id: "doc-3", number: "INV-0003" }), till);
    tillDriver.answers.push(
      {
        status: FiscalRecordStatus.Accepted,
        authorityReference: null,
        message: null,
        payload: null,
      },
      "unavailable",
    );
    expect((await service.submitPending(till, 10)).map((record) => record.sequence)).toEqual([1]);
    expect(logger.warnings).toEqual([
      [
        "fiscal.submit_stopped",
        {
          driver: "till-driver",
          unitId: "till_1",
          sequence: 2,
          left: 2,
          code: "fiscal_authority_unavailable",
          status: 503,
        },
      ],
    ]);
    expect(JSON.stringify(logger.warnings)).not.toContain("INV-000");
  });

  it("sets the oldest pending record's age per driver and the submit heartbeat", async () => {
    const { service, tillDriver, clock, metrics } = setup();
    await service.seal(fiscalDocument(), till);
    clock.current = new Date("2026-03-01T11:00:00Z");
    await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    clock.current = new Date("2026-03-02T09:30:00Z");
    tillDriver.answers.push("unavailable");
    await service.submitPending(till, 10);
    expect(metrics.gauges).toEqual([
      ["fiscal.pending.oldest_age", 23.5 * 3600, { driver: "till-driver" }],
      ["fiscal.submit.heartbeat", Date.parse("2026-03-02T09:30:00Z") / 1000, undefined],
    ]);
  });

  it("sets the age to zero once a driver's backlog is drained", async () => {
    const { service, clock, metrics } = setup();
    await service.seal(fiscalDocument(), till);
    clock.current = new Date("2026-03-01T12:00:00Z");
    await service.submitPending(till, 10);
    expect(metrics.gauges[0]).toEqual(["fiscal.pending.oldest_age", 0, { driver: "till-driver" }]);
  });

  it("stops cleanly at a real driver whose transport throws, keeping the record sealed", async () => {
    const logger = new RecordingLogger();
    const metrics = new RecordingMetrics();
    const journal = new MemoryFiscalJournalDriver();
    const clock = new TestClock();
    // The fake throws when nothing is queued, as a binding does when the network fails.
    const service = FiscalService.with(
      [new PeppolDriver(FiscalTransportFake.answering())],
      FiscalPackSourceFake.with({
        xx: {
          invoice: {
            ...mandate("peppol"),
            options: {
              accessPointUrl: "https://ap.test/send",
              customizationId: "urn:sample:customization",
              profileId: "urn:sample:profile",
              timeZone: "UTC",
            },
          },
          till: null,
        },
      }),
      journal,
      clock,
      logger,
      metrics,
    );
    const invoice = { ...till, channel: FiscalChannel.Invoice };
    await service.seal(fiscalDocument(), invoice);
    clock.current = new Date("2026-03-01T10:00:30Z");
    expect(await service.submitPending(invoice, 10)).toEqual([]);
    expect(await journal.pending("till_1", 10)).toHaveLength(1);
    expect(logger.warnings).toEqual([
      [
        "fiscal.submit_stopped",
        {
          driver: "peppol",
          unitId: "till_1",
          sequence: 1,
          left: 1,
          code: "fiscal_authority_unavailable",
          status: 0,
        },
      ],
    ]);
    expect(metrics.gauges[0]).toEqual(["fiscal.pending.oldest_age", 30, { driver: "peppol" }]);
  });

  it("stays silent and still works with no logger or metrics bound", async () => {
    const tillDriver = new RecordingDriver("till-driver");
    tillDriver.answers.push("unavailable");
    const service = FiscalService.with(
      [tillDriver],
      FiscalPackSourceFake.with({ xx: { invoice: null, till: mandate("till-driver") } }),
      new MemoryFiscalJournalDriver(),
      new TestClock(),
    );
    await service.seal(fiscalDocument(), till);
    expect(await service.submitPending(till, 10)).toEqual([]);
  });
});

/** A recording driver whose authority validates after accepting; `verdicts` answer each poll in order. */
class PollingDriver extends RecordingDriver {
  readonly verdicts: (SubmissionOutcome | null | "unavailable")[] = [];

  override async poll(): Promise<SubmissionOutcome | null> {
    const verdict = this.verdicts.shift() ?? null;
    if (verdict === "unavailable")
      throw FiscalAuthorityUnavailableError.create({ driver: this.key, status: 503 });
    return verdict;
  }
}

describe("FiscalService#pollSubmitted", () => {
  const handed: SubmissionOutcome = {
    status: FiscalRecordStatus.Submitted,
    authorityReference: "U",
    message: null,
    payload: null,
  };

  /** A service whose till driver polls, with two records submitted. */
  const polling = async () => {
    const driver = new PollingDriver("till-driver");
    driver.answers.push(handed, handed);
    const journal = new MemoryFiscalJournalDriver();
    const logger = new RecordingLogger();
    const service = FiscalService.with(
      [driver],
      FiscalPackSourceFake.with({ xx: { invoice: null, till: mandate("till-driver") } }),
      journal,
      new TestClock(),
      logger,
    );
    await service.seal(fiscalDocument(), till);
    await service.seal(fiscalDocument({ id: "doc-2", number: "INV-0002" }), till);
    await service.submitPending(till, 10);
    return { driver, journal, service, logger };
  };

  it("records the verdict and leaves undecided records submitted", async () => {
    const { driver, journal, service } = await polling();
    driver.verdicts.push(null, {
      status: FiscalRecordStatus.Accepted,
      authorityReference: null,
      message: null,
      payload: null,
    });
    const answered = await service.pollSubmitted(till, 10);
    expect(
      answered.map((record) => [record.sequence, record.status, record.authorityReference]),
    ).toEqual([[2, FiscalRecordStatus.Accepted, "U"]]);
    expect((await journal.submitted("till_1", 10)).map((record) => record.sequence)).toEqual([1]);
  });

  it("stops at an unreachable authority and logs the stop", async () => {
    const { driver, service, logger } = await polling();
    driver.verdicts.push("unavailable");
    expect(await service.pollSubmitted(till, 10)).toEqual([]);
    expect(driver.verdicts).toEqual([]);
    expect(logger.warnings.map(([event, fields]) => [event, fields?.["left"]])).toEqual([
      ["fiscal.poll_stopped", 2],
    ]);
  });

  it("skips drivers that do not poll", async () => {
    const { service, journal } = setup();
    await service.seal(fiscalDocument(), till);
    const [record] = await journal.pending("till_1", 1);
    if (record) await journal.update({ ...record, status: FiscalRecordStatus.Submitted });
    expect(await service.pollSubmitted(till, 10)).toEqual([]);
  });
});

const wholeCheck = fiscalDocument();
const [widget, book] = wholeCheck.lines as readonly [FiscalLine, FiscalLine];
const paidPart = (id: string, line: FiscalLine) => ({
  id,
  number: id,
  paidAt: new Date("2026-03-01T10:00:00Z"),
  lines: [line],
  payments: [{ method: "cash", amount: line.net.plus(line.tax) }],
});
const sample: FiscalCheck = { document: wholeCheck, parts: [paidPart("part-1", widget)] };
const checkService = (checkDocument?: CheckDocumentMode) =>
  FiscalService.with(
    [new RecordingDriver("till-driver")],
    FiscalPackSourceFake.with({
      xx: {
        invoice: null,
        till: { ...mandate("till-driver"), ...(checkDocument ? { checkDocument } : {}) },
      },
    }),
    new MemoryFiscalJournalDriver(),
    new TestClock(),
  );

describe("FiscalService#sealCheck", () => {
  it("seals each paid part once, as payments arrive", async () => {
    const fiscal = checkService(CheckDocumentMode.PerPart);
    const first = await fiscal.sealCheck(sample, till);
    const both = await fiscal.sealCheck(
      { document: wholeCheck, parts: [...sample.parts, paidPart("part-2", book)] },
      till,
    );
    expect(first.map((record) => record.documentId)).toEqual(["part-1"]);
    expect(both.map((record) => [record.documentId, record.sequence])).toEqual([
      ["part-1", 1],
      ["part-2", 2],
    ]);
  });

  it("seals the whole check only once it is paid", async () => {
    const fiscal = checkService(CheckDocumentMode.WholeCheck);
    expect(await fiscal.sealCheck(sample, till)).toEqual([]);
    const paid = await fiscal.sealCheck(
      { document: wholeCheck, parts: [...sample.parts, paidPart("part-2", book)] },
      till,
    );
    expect(paid.map((record) => record.documentId)).toEqual([wholeCheck.id]);
  });

  it("refuses a pack that names no check mode", async () => {
    await expect(checkService().sealCheck(sample, till)).rejects.toSatisfy((error: unknown) =>
      isRefusal(error, FiscalOptionsInvalidError),
    );
  });
});

describe("FiscalService#offlineStatus", () => {
  it("reports the backlog against the pack's window", async () => {
    const { service, clock } = setup(24);
    await service.seal(fiscalDocument(), till);
    const status = await service.offlineStatus(till);
    expect(status).toEqual({
      pending: 1,
      oldestSealedAt: new Date("2026-03-01T10:00:00Z"),
      deadline: new Date("2026-03-02T10:00:00Z"),
      overdue: false,
    });
    clock.current = new Date("2026-03-02T10:00:00Z");
    expect((await service.offlineStatus(till)).overdue).toBe(true);
  });

  it("has no deadline without a window or a backlog", async () => {
    const { service } = setup(null);
    expect(await service.offlineStatus(till)).toEqual({
      pending: 0,
      oldestSealedAt: null,
      deadline: null,
      overdue: false,
    });
    await service.seal(fiscalDocument(), till);
    expect((await service.offlineStatus(till)).deadline).toBeNull();
  });
});

describe("FiscalService#exportJournal", () => {
  it("exports the range through the pack's driver", async () => {
    const { service } = setup();
    await service.seal(fiscalDocument(), till);
    const file = await service.exportJournal(
      till,
      new Date("2026-03-01T00:00:00Z"),
      new Date("2026-03-02T00:00:00Z"),
    );
    expect(file).toEqual({
      fileName: "till_1.till-driver",
      contentType: "text/plain",
      encoding: "utf-8",
      content: "1",
    });
    expect(
      await service.exportJournal({ ...till, market: "yy" }, new Date(0), new Date()),
    ).toBeNull();
  });
});
