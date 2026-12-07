/**
 * Stackra file contract:
 * Purpose: unit tests of `EraseSubjectWorkflow`: `erase` deletes delete-rows, anonymises anonymise-rows and leaves
 *          shred-rows to the key; a legal hold keeps its rows and, when they carry shredded fields, keeps the key;
 *          `redact` nulls the declared fields in held outbox messages naming the subject and the receipt counts them,
 *          and a held message it could not rewrite shows as `unredacted` (STA-2629);
 *          `receipt` records `SubjectErased` and, when asked, the `ServiceAcked` erasure ack; `output` is the receipt;
 *          an unredacted message reaches the recorded `SubjectErased` (its count and a `kept` entry) and the ack's
 *          `kept`, and is logged as a warning with ids and counts only; a saga built without a container (the three
 *          arguments of 0.34, STA-3462) still counts and records it, and logs nothing;
 *          a shredded field that is not subject-sealed, or a declared method weaker than its field's data class,
 *          refuses the erasure before any row is touched, and so does a declaration that resolves to no field.
 * Boundary: test only; the steps are called directly in order with a hand-built run and step context, the memory
 *           store, the salt fake, the memory outbox and a hold registry connected through `connectHoldRegistry`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0189 (decisions 2 and 4); ADR 0134; ADR 0212; STA-1375; stackra-263;
 *                     ADR 0540 (decision 5).
 */
import type { AnyClass, Container } from "@stackra/container";
import { Driver } from "@stackra/container";
import { Logger } from "@stackra/contracts";
import {
  AiAudience,
  Classify,
  DataClass,
  ExportLabel,
  FieldEncryption,
  HasEncryptedFields,
  MaskMethod,
  Model,
  RetentionBound,
  SearchSnippet,
  SubjectErasure,
  SupportAccess,
} from "@stackra/model";
import { connectHoldRegistry } from "@stackra/database";
import { HoldRegistry } from "@stackra/database/contracts";
import type { Event } from "@stackra/events";
import { MemoryOutboxDriver } from "@stackra/outbox";
import { MessageKind } from "@stackra/outbox/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { ServiceAcked } from "@stackra/workflow";
import type { StepContext } from "@stackra/workflow";

import { ErasureMethod } from "#contracts/enums/erasure-method.enum";
import { Address } from "#core/__tests__/address.fixture";
import { AddressPersonalData } from "#core/__tests__/address-personal-data.fixture";
import { Customer } from "#core/__tests__/customer.fixture";
import { CustomerPersonalData } from "#core/__tests__/customer-personal-data.fixture";
import { SUBJECT } from "#core/__tests__/subject.fixture";
import { PersonalData } from "#core/bases/personal-data.base";
import { MemoryPersonalDataStoreDriver } from "#core/drivers/memory-personal-data-store.driver";
import { SubjectErased } from "#core/events/subject-erased.event";
import { registerPersonalData } from "#core/functions/register-personal-data.function";
import { EraseSubjectOutput } from "#node/schemas/erase-subject-output.schema";
import { EraseSubjectWorkflow } from "#node/workflows/erase-subject.workflow";
import { clearPersonalData } from "#testing/clear-personal-data.function";
import { SubjectSaltStoreFake } from "#testing/subject-salt-store.fake";

/** A note sealed under the scope's key, not the subject's. */
class Note extends Model.with(HasEncryptedFields("body")) {
  id!: string;

  userId!: string;

  body!: string;
}

/** Lists no fields, and `Note` classifies none: it would erase nothing. */
class EmptyNotePersonalData extends PersonalData({
  model: () => Note,
  subject: "userId",
}) {}

/** Wrongly shreds the scope-sealed body. */
class NotePersonalData extends PersonalData({
  model: () => Note,
  subject: "userId",
  fields: { body: ErasureMethod.Shred },
}) {}

/** A class whose fields leave with their row. */
class CaseFileDataClass extends DataClass({
  key: "case_file",
  ai: AiAudience.Never,
  support: SupportAccess.Hidden,
  search: SearchSnippet.NoSnippet,
  export: ExportLabel.Labelled,
  encrypt: FieldEncryption.Clear,
  erasure: SubjectErasure.Delete,
  retention: RetentionBound.None,
  mask: MaskMethod.Null,
}) {}

/** A case whose summary's class deletes the row. */
class CaseFile extends Model {
  @Classify(CaseFileDataClass)
  summary!: string | null;

  id!: string;

  userId!: string;
}

/** Wrongly only anonymises a field its class deletes. */
class CaseFilePersonalData extends PersonalData({
  model: () => CaseFile,
  subject: "userId",
  fields: { summary: ErasureMethod.Anonymise },
}) {}

/** When every run ends. */
const NOW = new Date("2026-10-28T12:00:00Z");

/** Keeps the warnings it is given. */
class RecordingLogger extends Logger {
  readonly warnings: { event: string; context: unknown }[] = [];

  debug(): void {}

  info(): void {}

  warn(event: string, context?: unknown): void {
    this.warnings.push({ event, context });
  }

  error(): void {}
}

/** A container that binds `logger` as the `Logger`. */
function logging(logger: RecordingLogger): Container {
  return {
    has: (type: unknown) => type === Logger,
    get: () => logger,
  } as unknown as Container;
}

/** A container that binds no logger. */
const QUIET = { has: () => false, get: () => undefined } as unknown as Container;

/** Holds the listed ids of one model. */
class ListHoldRegistryDriver extends Driver(HoldRegistry) {
  readonly held: Set<string>;

  constructor(held: readonly string[]) {
    super();
    this.held = new Set(held);
  }

  async heldAmong<M extends object>(_model: AnyClass<M>, ids: readonly string[]) {
    return new Set(ids.filter((id) => this.held.has(id)));
  }
}

/** The subject's two customers and two addresses, and another person's address. */
function seeded(): MemoryPersonalDataStoreDriver {
  const store = new MemoryPersonalDataStoreDriver();
  store.put(Customer, [
    { id: "cus_1", userId: SUBJECT, name: "sealed:1", phone: "+966500000000" },
    { id: "cus_2", userId: SUBJECT, name: "sealed:2", phone: "+966500000001" },
  ]);
  store.put(Address, [
    { id: "adr_1", userId: SUBJECT, line: "1 King Fahd Rd" },
    { id: "adr_2", userId: SUBJECT, line: "2 Olaya St" },
    { id: "adr_3", userId: "usr_other", line: "3 Tahlia St" },
  ]);
  return store;
}

/** Runs every step in order, as the engine would, and returns the output and the recorded events. */
async function runAll(
  workflow: EraseSubjectWorkflow,
  input: { erasureId: string; subject: string; ackAs?: string },
) {
  const events: Event[] = [];
  const ctx = { now: () => new Date(NOW), record: (event: Event) => events.push(event) };
  const results: Record<string, unknown> = {};
  const run = { id: "wfr_1", input, results } as never;
  results["erase"] = await workflow.erase(run);
  results["redact"] = await workflow.redact(run);
  results["shred"] = await workflow.shred(run);
  results["receipt"] = await workflow.receipt(run, ctx as unknown as StepContext);
  return { output: workflow.output(run), events };
}

afterEach(() => {
  clearPersonalData();
  connectHoldRegistry(undefined);
});

describe("EraseSubjectWorkflow", () => {
  it("deletes, anonymises, shreds the key and issues the receipt", async () => {
    registerPersonalData("crm", [CustomerPersonalData, AddressPersonalData]);
    const store = seeded();
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);

    const { output, events } = await runAll(
      new EraseSubjectWorkflow(store, salts, new MemoryOutboxDriver(), QUIET),
      {
        erasureId: "era_1",
        subject: SUBJECT,
      },
    );

    expect(store.all(Address).map(({ id }) => id)).toEqual(["adr_3"]);
    expect(store.all(Customer).map(({ id, name, phone }) => ({ id, name, phone }))).toEqual([
      { id: "cus_1", name: "sealed:1", phone: null },
      { id: "cus_2", name: "sealed:2", phone: null },
    ]);
    expect(salts.calls("destroy")).toEqual([SUBJECT]);
    expect(output).toBeInstanceOf(EraseSubjectOutput);
    expect({ ...output }).toEqual({
      erasureId: "era_1",
      subject: SUBJECT,
      erased: [
        { kind: "crm.customer", method: "anonymise", count: 2 },
        { kind: "crm.address", method: "delete", count: 2 },
      ],
      kept: [],
      shredded: true,
      unredacted: 0,
      at: NOW.toISOString(),
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(SubjectErased);
    expect((events[0] as SubjectErased).unredacted).toBe(0);
  });

  it("keeps held rows and the key when a held row has shredded fields", async () => {
    registerPersonalData("crm", [CustomerPersonalData, AddressPersonalData]);
    connectHoldRegistry(new ListHoldRegistryDriver(["cus_2", "adr_2"]));
    const store = seeded();
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);

    const { output } = await runAll(
      new EraseSubjectWorkflow(store, salts, new MemoryOutboxDriver(), QUIET),
      {
        erasureId: "era_2",
        subject: SUBJECT,
      },
    );

    expect(store.all(Address).map(({ id }) => id)).toEqual(["adr_2", "adr_3"]);
    expect(store.all(Customer).find(({ id }) => id === "cus_2")?.["phone"]).toBe("+966500000001");
    expect(salts.calls("destroy")).toEqual([]);
    expect(output.shredded).toBe(false);
    expect(output.erased).toEqual([
      { kind: "crm.customer", method: "anonymise", count: 1 },
      { kind: "crm.address", method: "delete", count: 1 },
    ]);
    expect(output.kept).toEqual([
      { kind: "crm.customer", reason: "hold", count: 1 },
      { kind: "crm.address", reason: "hold", count: 1 },
    ]);
  });

  it("still shreds when only rows without shredded fields are held", async () => {
    registerPersonalData("crm", [AddressPersonalData]);
    connectHoldRegistry(new ListHoldRegistryDriver(["adr_1"]));
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);

    const { output } = await runAll(
      new EraseSubjectWorkflow(seeded(), salts, new MemoryOutboxDriver(), QUIET),
      {
        erasureId: "era_3",
        subject: SUBJECT,
      },
    );

    expect(output.shredded).toBe(true);
    expect(output.kept).toEqual([{ kind: "crm.address", reason: "hold", count: 1 }]);
  });

  it("nulls the declared fields of held outbox messages naming the subject and counts them", async () => {
    registerPersonalData("crm", [CustomerPersonalData, AddressPersonalData]);
    const outbox = new MemoryOutboxDriver();
    const at = new Date(NOW);
    const held = {
      kind: MessageKind.Event,
      type: "crm.customer.moved.v1",
      meta: {},
      occurredAt: at,
      attempts: 0,
      availableAt: at,
    };
    await outbox.write([
      {
        ...held,
        id: "evt_A",
        data: { userId: SUBJECT, line: "1 King Fahd Rd", phone: "+966500000000" },
      },
      { ...held, id: "evt_B", data: { userId: "usr_other", line: "3 Tahlia St" } },
    ]);

    const { output } = await runAll(
      new EraseSubjectWorkflow(seeded(), SubjectSaltStoreFake.holding([SUBJECT]), outbox, QUIET),
      { erasureId: "era_5", subject: SUBJECT },
    );

    expect(outbox.stored().map(({ data }) => data)).toEqual([
      { userId: SUBJECT, line: null, phone: null },
      { userId: "usr_other", line: "3 Tahlia St" },
    ]);
    expect(output.erased).toContainEqual({ kind: "outbox.message", method: "anonymise", count: 1 });
    expect(output.unredacted).toBe(0);
  });

  it("reports a held platform message it could not rewrite as unredacted (STA-2629)", async () => {
    registerPersonalData("crm", [CustomerPersonalData, AddressPersonalData]);
    /** The subject's tenant session: row security hides the platform message `evt_P` from its update. */
    class OwnerSessionOutbox extends MemoryOutboxDriver {
      override async rewrite(id: `evt_${string}`, data: unknown): Promise<boolean> {
        return id === "evt_P" ? false : super.rewrite(id, data);
      }
    }
    const outbox = new OwnerSessionOutbox();
    const at = new Date(NOW);
    const held = {
      kind: MessageKind.Event,
      type: "crm.customer.moved.v1",
      meta: {},
      occurredAt: at,
      attempts: 0,
      availableAt: at,
    };
    await outbox.write([
      { ...held, id: "evt_A", data: { userId: SUBJECT, phone: "+966500000000" } },
      { ...held, id: "evt_P", data: { userId: SUBJECT, phone: "+966500000000" } },
    ]);

    const logger = new RecordingLogger();
    const { output, events } = await runAll(
      new EraseSubjectWorkflow(
        seeded(),
        SubjectSaltStoreFake.holding([SUBJECT]),
        outbox,
        logging(logger),
      ),
      { erasureId: "era_6", subject: SUBJECT, ackAs: "commerce" },
    );

    const unredacted = { kind: "outbox.message", reason: "unredacted", count: 1 };
    expect(output.unredacted).toBe(1);
    expect(output.kept).toEqual([unredacted]);
    expect(output.erased).toContainEqual({ kind: "outbox.message", method: "anonymise", count: 1 });
    // what completeness is read from: the durable receipt and the ack the coordinating service waits on
    const receipt = events.find((event) => event instanceof SubjectErased) as SubjectErased;
    expect(receipt.unredacted).toBe(1);
    expect(receipt.kept).toEqual([unredacted]);
    const ack = events.find((event) => event instanceof ServiceAcked) as ServiceAcked;
    expect(ack.kept).toEqual([unredacted]);
    expect(logger.warnings).toEqual([
      { event: "privacy.erasure_unredacted", context: { erasureId: "era_6", unredacted: 1 } },
    ]);
  });

  it("builds with the three arguments of 0.34 and still reports an unredacted message (STA-3462)", async () => {
    registerPersonalData("crm", [CustomerPersonalData, AddressPersonalData]);
    /** The subject's tenant session: row security hides the platform message `evt_P` from its update. */
    class OwnerSessionOutbox extends MemoryOutboxDriver {
      override async rewrite(id: `evt_${string}`, data: unknown): Promise<boolean> {
        return id === "evt_P" ? false : super.rewrite(id, data);
      }
    }
    const outbox = new OwnerSessionOutbox();
    const at = new Date(NOW);
    await outbox.write([
      {
        kind: MessageKind.Event,
        type: "crm.customer.moved.v1",
        meta: {},
        occurredAt: at,
        attempts: 0,
        availableAt: at,
        id: "evt_P",
        data: { userId: SUBJECT, phone: "+966500000000" },
      },
    ]);

    // No container: the starter's erasure test builds the saga this way, so 0.35 must not refuse it.
    const { output, events } = await runAll(
      new EraseSubjectWorkflow(seeded(), SubjectSaltStoreFake.holding([SUBJECT]), outbox),
      { erasureId: "era_7", subject: SUBJECT },
    );

    const unredacted = { kind: "outbox.message", reason: "unredacted", count: 1 };
    expect(output.unredacted).toBe(1);
    expect(output.kept).toEqual([unredacted]);
    const receipt = events.find((event) => event instanceof SubjectErased) as SubjectErased;
    expect(receipt.unredacted).toBe(1);
  });

  it("reads a redact result stored as a bare count by a run started before STA-2629", async () => {
    registerPersonalData("crm", [AddressPersonalData]);
    const workflow = new EraseSubjectWorkflow(
      seeded(),
      SubjectSaltStoreFake.holding([SUBJECT]),
      new MemoryOutboxDriver(),
      QUIET,
    );
    const results: Record<string, unknown> = {};
    const run = { id: "wfr_1", input: { erasureId: "era_7", subject: SUBJECT }, results } as never;
    results["erase"] = await workflow.erase(run);
    results["redact"] = 2;
    results["shred"] = await workflow.shred(run);
    results["receipt"] = NOW.toISOString();
    const output = workflow.output(run);
    expect(output.erased).toContainEqual({ kind: "outbox.message", method: "anonymise", count: 2 });
    expect(output.unredacted).toBe(0);
  });

  it("acks the waiting service with what it kept", async () => {
    registerPersonalData("crm", [AddressPersonalData]);
    connectHoldRegistry(new ListHoldRegistryDriver(["adr_1"]));

    const { events } = await runAll(
      new EraseSubjectWorkflow(
        seeded(),
        SubjectSaltStoreFake.holding([]),
        new MemoryOutboxDriver(),
        QUIET,
      ),
      { erasureId: "era_4", subject: SUBJECT, ackAs: "commerce" },
    );

    const ack = events.find((event) => event instanceof ServiceAcked) as ServiceAcked | undefined;
    expect(ack?.subject).toBe("era_4");
    expect(ack?.service).toBe("commerce");
    expect(ack?.kept).toEqual([{ kind: "crm.address", reason: "hold", count: 1 }]);
  });

  it("declares the steps in order and no undo", () => {
    const steps = Object.getOwnPropertyNames(EraseSubjectWorkflow.prototype).filter(
      (name) => name !== "constructor",
    );
    expect(steps).toEqual(["erase", "redact", "shred", "receipt", "output"]);
  });

  it("refuses to erase anything while a shredded field is not subject-sealed", async () => {
    registerPersonalData("crm", [CustomerPersonalData, NotePersonalData]);
    const store = seeded();
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);
    const workflow = new EraseSubjectWorkflow(store, salts, new MemoryOutboxDriver(), QUIET);

    await expect(runAll(workflow, { erasureId: "era_1", subject: SUBJECT })).rejects.toThrow(
      /crm\.note\.body/,
    );
    expect(store.all(Customer)).toHaveLength(2);
    expect(salts.calls("destroy")).toEqual([]);
  });

  it("refuses to erase anything while a declared method is weaker than its field's data class", async () => {
    registerPersonalData("legal", [CustomerPersonalData, CaseFilePersonalData]);
    const store = seeded();
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);
    const workflow = new EraseSubjectWorkflow(store, salts, new MemoryOutboxDriver(), QUIET);

    await expect(runAll(workflow, { erasureId: "era_1", subject: SUBJECT })).rejects.toThrow(
      /legal\.case_file\.summary \(anonymise below delete\)/,
    );
    expect(store.all(Customer)).toHaveLength(2);
    expect(salts.calls("destroy")).toEqual([]);
  });

  it("refuses to erase anything while a declaration resolves to no field (personal_data_no_fields)", async () => {
    registerPersonalData("crm", [CustomerPersonalData, EmptyNotePersonalData]);
    const store = seeded();
    const salts = SubjectSaltStoreFake.holding([SUBJECT]);
    const workflow = new EraseSubjectWorkflow(store, salts, new MemoryOutboxDriver(), QUIET);

    await expect(runAll(workflow, { erasureId: "era_1", subject: SUBJECT })).rejects.toThrow(
      /erases no field.*EmptyNotePersonalData/,
    );
    expect(store.all(Customer)).toHaveLength(2);
    expect(salts.calls("destroy")).toEqual([]);
  });
});
