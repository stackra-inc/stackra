/**
 * Stackra file contract:
 * Purpose: `FiscalService`, the engine: it reads the market pack for a document's market and channel, picks the
 *          driver the pack names, seals the document onto the unit's chain (offline-capable, idempotent per
 *          document), seals a guest check's documents under the pack's check mode, submits pending records in order
 *          when the authority is reachable, polls submitted records for the authority's verdict, reports how far a
 *          unit is behind against the pack's reporting window, and exports the journal.
 * Boundary: a `Service` over every driver the host registers (its subclass's `drivers`, or `FiscalService.with`),
 *           because the driver is chosen per call from pack data rather than bound once. The constructor takes class
 *           tokens only (ADR 0294 rule 17). It names no market and holds no value of its own: windows and options
 *           are pack data, the time is the `Clock`'s. A pack with no mandate in a channel means nothing is sealed.
 *           Telemetry is optional (trailing `Logger` and `Metrics`; unbound means silent): a submit or poll run that
 *           stops at an unreachable authority logs a warning, and each submit run sets the oldest-pending-age gauge per
 *           driver and the submit heartbeat gauge. The host's cron that calls `submitPending` also gets its liveness
 *           heartbeat from `@stackra/scheduler` (ADR 0184 decision 4); the gauge says a run completed, not only that
 *           one was queued.
 * Runtime: isomorphic
 * Governing contract: ADR 0364 (decisions 1, 2, 3 and 7); ADR 0363 (decisions 3 and 4); ADR 0184 (decisions 1 and 4).
 */
import { Service } from "@stackra/container";
import type { Clock, Logger, Metrics } from "@stackra/contracts";

import type { FiscalDriver } from "#contracts/ports/fiscal-driver.port";
import type { FiscalJournal } from "#contracts/ports/fiscal-journal.port";
import type { FiscalPackSource } from "#contracts/ports/fiscal-pack-source.port";
import type { FiscalCheck } from "#contracts/types/fiscal-check.type";
import type { FiscalDocument } from "#contracts/types/fiscal-document.type";
import type { FiscalMandate } from "#contracts/types/fiscal-mandate.type";
import type { FiscalRecord } from "#contracts/types/fiscal-record.type";
import type { FiscalTarget } from "#contracts/types/fiscal-target.type";
import type { JournalExport } from "#contracts/types/journal-export.type";
import type { OfflineStatus } from "#contracts/types/offline-status.type";
import type { SubmissionOutcome } from "#contracts/types/submission-outcome.type";
import { FISCAL_LOG_EVENTS } from "#core/constants/fiscal-log-events.constant";
import { FISCAL_METRICS } from "#core/constants/fiscal-metrics.constant";
import { FiscalAuthorityUnavailableError } from "#core/errors/fiscal-authority-unavailable.error";
import { FiscalChainConflictError } from "#core/errors/fiscal-chain-conflict.error";
import { FiscalDriverMissingError } from "#core/errors/fiscal-driver-missing.error";
import { FiscalOptionsInvalidError } from "#core/errors/fiscal-options-invalid.error";
import { checkDocuments } from "#core/functions/check-documents.function";
import { optionsOf } from "#core/functions/options-of.function";

/** Milliseconds in an hour. */
const HOUR = 3_600_000;

/** Milliseconds in a second. */
const SECOND = 1000;

/**
 * Seals, submits and exports fiscal records for any market a pack covers.
 *
 * @example
 * const fiscal = FiscalService.with([new ZatcaDriver(signer, transport), new TseDriver(device)], packs, journal, clock);
 * const record = await fiscal.seal(document, { market: "sa", channel: FiscalChannel.Till, unitId: "till_1" });
 */
export abstract class FiscalService extends Service {
  /** Every driver the host offers, declared by its subclass; a later one with the same key replaces an earlier one. */
  protected abstract readonly drivers: readonly FiscalDriver[];

  /** Registered drivers by key, built on first use. */
  private byKey: ReadonlyMap<string, FiscalDriver> | undefined;

  /** Reads the pack's fiscal section. */
  private readonly packs: FiscalPackSource;

  /** Holds every unit's chain. */
  private readonly journal: FiscalJournal;

  /** Tells the time. */
  private readonly clock: Clock;

  /** Where a stopped run is reported, when the host binds a logger. */
  private readonly logger: Logger | undefined;

  /** Where the backlog age and the submit heartbeat go, when the host binds metrics. */
  private readonly metrics: Metrics | undefined;

  /**
   * @param packs - the market-pack source.
   * @param journal - the journal.
   * @param clock - the clock.
   * @param logger - the host's logger, for a run that stops at an unreachable authority; optional.
   * @param metrics - the host's metrics, for the backlog age and the submit heartbeat; optional.
   */
  constructor(
    packs: FiscalPackSource,
    journal: FiscalJournal,
    clock: Clock,
    logger?: Logger,
    metrics?: Metrics,
  ) {
    super();
    this.packs = packs;
    this.journal = journal;
    this.clock = clock;
    this.logger = logger;
    this.metrics = metrics;
  }

  /**
   * A service over `drivers`, for a host that builds it by hand.
   * @param drivers - every driver the host offers; a later one with the same key replaces an earlier one.
   * @param packs - the market-pack source.
   * @param journal - the journal.
   * @param clock - the clock.
   * @param logger - the host's logger; optional.
   * @param metrics - the host's metrics; optional.
   */
  static with(
    drivers: readonly FiscalDriver[],
    packs: FiscalPackSource,
    journal: FiscalJournal,
    clock: Clock,
    logger?: Logger,
    metrics?: Metrics,
  ): FiscalService {
    return new (class extends FiscalService {
      protected override readonly drivers = drivers;
    })(packs, journal, clock, logger, metrics);
  }

  /**
   * Seals the document under the pack in force on its issue date. Sealing the same document on the same unit again
   * returns the stored record, so a retry never signs twice.
   *
   * @returns the record, or `null` when the market's pack asks nothing in this channel.
   * @throws FiscalDriverMissingError when the pack names a driver that is not registered.
   * @throws FiscalChainConflictError when another seal took the chain position first; seal again.
   */
  async seal(document: FiscalDocument, target: FiscalTarget): Promise<FiscalRecord | null> {
    const existing = await this.journal.find(target.unitId, document.id);
    if (existing) return existing;
    const mandate = await this.mandate(target, document.issuedAt);
    if (!mandate) return null;
    const driver = this.driver(target, mandate.driver);
    const previous = await this.journal.last(target.unitId);
    const sequence = (previous?.sequence ?? 0) + 1;
    const now = this.clock.now();
    const sealed = await driver.seal(document, {
      unitId: target.unitId,
      options: optionsOf(mandate, target),
      previous,
      sequence,
      now,
    });
    const record: FiscalRecord = {
      unitId: target.unitId,
      sequence,
      market: target.market,
      channel: target.channel,
      driver: driver.key,
      documentId: document.id,
      documentNumber: document.number,
      payload: sealed.payload,
      contentType: sealed.contentType,
      hash: sealed.hash,
      previousHash: previous?.hash ?? null,
      signature: sealed.signature,
      qr: sealed.qr,
      marks: sealed.marks,
      sealedAt: now,
      status: sealed.status,
      submittedAt: null,
      authorityReference: null,
      message: null,
    };
    if (!(await this.journal.append(record)))
      throw FiscalChainConflictError.create({ unitId: target.unitId, sequence });
    return record;
  }

  /**
   * Submits up to `limit` sealed records of the unit, lowest sequence first, under the pack in force when each was
   * sealed. Stops at the first record the authority does not take, so order is kept and the rest wait; the stop is
   * logged as `fiscal.submit_stopped`. Once the run completes it sets, through the bound `Metrics`, the age of each
   * driver's oldest record still sealed (`fiscal.pending.oldest_age`) and the submit heartbeat.
   *
   * @returns the records that got an answer, as updated in the journal.
   * @throws FiscalDriverMissingError when a record's driver is no longer registered.
   */
  async submitPending(target: FiscalTarget, limit: number): Promise<FiscalRecord[]> {
    const answered: FiscalRecord[] = [];
    const batch = await this.journal.pending(target.unitId, limit);
    for (const [index, record] of batch.entries()) {
      const mandate = await this.mandate(
        { ...target, market: record.market, channel: record.channel },
        record.sealedAt,
      );
      const driver = this.driver(target, record.driver);
      let outcome: SubmissionOutcome;
      try {
        outcome = await driver.submit(record, {
          unitId: target.unitId,
          options: optionsOf(mandate, target),
        });
      } catch (error) {
        if (!(error instanceof FiscalAuthorityUnavailableError)) throw error;
        this.stopped(FISCAL_LOG_EVENTS.submitStopped, target, record, batch.length - index, error);
        break;
      }
      const updated: FiscalRecord = {
        ...record,
        status: outcome.status,
        authorityReference: outcome.authorityReference,
        message: outcome.message,
        payload: outcome.payload ?? record.payload,
        submittedAt: this.clock.now(),
      };
      await this.journal.update(updated);
      answered.push(updated);
    }
    await this.measureBacklog(target, limit, batch);
    return answered;
  }

  /**
   * Asks the authority for its verdict on up to `limit` of the unit's `submitted` records, lowest sequence first, under
   * the pack in force when each was sealed (validity polling, ADR 0364 open question 2). The host schedules the call
   * (a cron or workflow step); records whose driver has no `poll`, and records still undecided, are left as they are.
   * Stops at an unreachable authority, logged as `fiscal.poll_stopped`.
   *
   * @returns the records that got a verdict, as updated in the journal.
   * @throws FiscalDriverMissingError when a record's driver is no longer registered.
   */
  async pollSubmitted(target: FiscalTarget, limit: number): Promise<FiscalRecord[]> {
    const answered: FiscalRecord[] = [];
    const batch = await this.journal.submitted(target.unitId, limit);
    for (const [index, record] of batch.entries()) {
      const driver = this.driver(target, record.driver);
      if (!driver.poll) continue;
      const mandate = await this.mandate(
        { ...target, market: record.market, channel: record.channel },
        record.sealedAt,
      );
      let outcome: SubmissionOutcome | null;
      try {
        outcome = await driver.poll(record, {
          unitId: target.unitId,
          options: optionsOf(mandate, target),
        });
      } catch (error) {
        if (!(error instanceof FiscalAuthorityUnavailableError)) throw error;
        this.stopped(FISCAL_LOG_EVENTS.pollStopped, target, record, batch.length - index, error);
        break;
      }
      if (!outcome) continue;
      const updated: FiscalRecord = {
        ...record,
        status: outcome.status,
        authorityReference: outcome.authorityReference ?? record.authorityReference,
        message: outcome.message,
        payload: outcome.payload ?? record.payload,
        submittedAt: this.clock.now(),
      };
      await this.journal.update(updated);
      answered.push(updated);
    }
    return answered;
  }

  /**
   * Seals the fiscal documents a guest check paid in parts issues now, under the pack's `checkDocument` mode: one per
   * paid part, or the whole check once the parts cover it. Each goes through `seal`, so calling again after every
   * payment returns the parts already sealed and seals only what is new.
   *
   * @returns the records, in order; empty when the pack asks nothing in this channel or the whole check is not paid.
   * @throws FiscalOptionsInvalidError when the pack names no `checkDocument` mode.
   * @throws FiscalDocumentInvalidError when a part has no lines under `per_part`.
   */
  async sealCheck(check: FiscalCheck, target: FiscalTarget): Promise<FiscalRecord[]> {
    const mandate = await this.mandate(target, check.document.issuedAt);
    if (!mandate) return [];
    if (!mandate.checkDocument)
      throw FiscalOptionsInvalidError.create({
        driver: mandate.driver,
        issues: "checkDocument: required to seal a guest check",
      });
    const records: FiscalRecord[] = [];
    for (const document of checkDocuments(check, mandate.checkDocument)) {
      const record = await this.seal(document, target);
      if (record) records.push(record);
    }
    return records;
  }

  /**
   * How far the unit is behind: the sealed records, the oldest one's time and the deadline the pack's reporting
   * window sets for it today.
   */
  async offlineStatus(target: FiscalTarget): Promise<OfflineStatus> {
    const now = this.clock.now();
    // shortcut: reads the whole backlog to count it; a till's backlog is hours of receipts. Add a count to the port if
    // a server unit ever queues more.
    const pending = await this.journal.pending(target.unitId, Number.MAX_SAFE_INTEGER);
    const oldest = pending[0] ?? null;
    const window = (await this.mandate(target, now))?.reportingWindowHours ?? null;
    const deadline =
      oldest && window !== null ? new Date(oldest.sealedAt.getTime() + window * HOUR) : null;
    return {
      pending: pending.length,
      oldestSealedAt: oldest?.sealedAt ?? null,
      deadline,
      overdue: deadline !== null && now.getTime() >= deadline.getTime(),
    };
  }

  /**
   * The unit's records sealed in `[from, to)` by the driver the pack names today, in that driver's export format.
   *
   * @returns the export, or `null` when the pack asks nothing in this channel.
   * @throws FiscalDriverMissingError when the pack names a driver that is not registered.
   */
  async exportJournal(target: FiscalTarget, from: Date, to: Date): Promise<JournalExport | null> {
    const mandate = await this.mandate(target, this.clock.now());
    if (!mandate) return null;
    const driver = this.driver(target, mandate.driver);
    const records = (await this.journal.range(target.unitId, from, to)).filter(
      (record) => record.driver === driver.key,
    );
    return driver.exportJournal(records, {
      unitId: target.unitId,
      options: optionsOf(mandate, target),
    });
  }

  /**
   * Logs a run that stopped at `record` because its authority was unreachable: the driver, the unit, how many records of
   * the run are left (that one included), and the refusal's code and status. Never the payload.
   */
  private stopped(
    event: string,
    target: FiscalTarget,
    record: FiscalRecord,
    left: number,
    error: FiscalAuthorityUnavailableError,
  ): void {
    this.logger?.warn(event, {
      driver: record.driver,
      unitId: target.unitId,
      sequence: record.sequence,
      left,
      code: error.code,
      status: error.status,
    });
  }

  /**
   * Sets the backlog gauges after a submit run: for each driver of the run's batch or of what is still sealed, the
   * seconds since its oldest still-sealed record was sealed (0 when none is left), then the submit heartbeat.
   */
  private async measureBacklog(
    target: FiscalTarget,
    limit: number,
    batch: readonly FiscalRecord[],
  ): Promise<void> {
    const metrics = this.metrics;
    if (!metrics) return;
    const now = this.clock.now().getTime();
    // Lowest sequence first, so the first record of a driver is its oldest.
    const oldest = new Map<string, Date>();
    for (const record of await this.journal.pending(target.unitId, limit))
      if (!oldest.has(record.driver)) oldest.set(record.driver, record.sealedAt);
    const drivers = new Set([...batch.map((record) => record.driver), ...oldest.keys()]);
    for (const driver of drivers) {
      const sealedAt = oldest.get(driver);
      const age = sealedAt ? Math.max(0, Math.floor((now - sealedAt.getTime()) / SECOND)) : 0;
      metrics.gauge(FISCAL_METRICS.pendingOldestAge, age, { driver });
    }
    metrics.gauge(FISCAL_METRICS.submitHeartbeat, Math.floor(now / SECOND));
  }

  /** The pack's mandate for the target's channel on a date. */
  private async mandate(target: FiscalTarget, on: Date): Promise<FiscalMandate | null> {
    return (await this.packs.section(target.market, on))?.[target.channel] ?? null;
  }

  /** The registered driver with a key. */
  private driver(target: FiscalTarget, key: string): FiscalDriver {
    this.byKey ??= new Map(this.drivers.map((registered) => [registered.key, registered]));
    const driver = this.byKey.get(key);
    if (!driver)
      throw FiscalDriverMissingError.create({
        market: target.market,
        channel: target.channel,
        driver: key,
      });
    return driver;
  }
}
