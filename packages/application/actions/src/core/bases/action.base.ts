/**
 * Stackra file contract:
 * Purpose: `Action({ key, actors, ... })`, the kind base of a state change: one class drives the endpoint, the MCP tool,
 *          the job, the intent and the generated clients. Input and output are the types of its `handle`.
 * Boundary: called only (a key and actors are required, so a bare `extends Action` fails to compile). The options are
 *           checked and recorded in the kind registry with their defaults applied; the module, the locked key, the
 *           permission and the route are derived by gen. A binding: dependencies are constructor parameters. It runs
 *           only through `ActionPipeline`, never by calling `handle` from another class.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16, 20, 21 and 25); ADR 0305 (rules 2, 28 and 30); ADR 0098 (actions are the
 *                     unit); ADR 0136; ADR 0138 (as amended); ADR 0338 (decision 5: `offline.cap`); ADR 0337
 *                     (decisions 4 and 5: `accepts`); ADR 0360 (decision 4: the tool default); ADR 0099 (decision 2:
 *                     `effects`); STA-813 (`approval`; ADR 0509 for the declared stage); ADR 0406 (`stepUp`);
 *                     ADR 0098 (`credentials: "ignore"`, on an anonymous-only action only); spec *                     generative-ui-tools-artifacts (G1b: `stream`, `stream_not_replayable`); STA-3604 (`rateLimit`
 *                     takes `{ perMinute }` or `{ max, windowSeconds }`).
 */
import { createKind } from "@stackra/container";
import { ActorKind, AssuranceLevel, Duration, Enum, MeterKind } from "@stackra/contracts";
import { duration } from "@stackra/validation";

import { Effect } from "#contracts/enums/effect.enum";
import { ApprovalCondition } from "#core/bases/approval-condition.base";
import { Precondition } from "#core/bases/precondition.base";
import { RULE_VERSION_PATTERN } from "#core/constants/rule-version-pattern.constant";
import { STEP_UP_EXEMPTIBLE_ACTORS } from "#core/constants/step-up-exemptible-actors.constant";
import { ConflictResolution } from "#core/enums/conflict-resolution.enum";
import { Idempotency } from "#core/enums/idempotency.enum";
import { IdMinting } from "#core/enums/id-minting.enum";
import { OfflineMode } from "#core/enums/offline-mode.enum";
import { OfflinePrecondition } from "#core/enums/offline-precondition.enum";
import { readCallOptions } from "#core/functions/read-call-options.function";
import type { ActionApproval } from "#core/types/action-approval.type";
import type { ActionClass } from "#core/types/action-class.type";
import type { ActionContext } from "#core/types/action-context.type";
import type { ActionOptions } from "#core/types/action-options.type";

/** A five-field cron expression: minute, hour, day of month, month, day of week. */
const CRON = /^\S+(?:\s+\S+){4}$/;

/** A meter name: dotted snake_case (`messages.sent`). */
const METER_NAME = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*$/;

/** Whether `value` is a whole number from 1: a rate limit's `perMinute`, `max` or `windowSeconds`. */
function isWholeFromOne(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1;
}

/** The instance side every action shares. */
abstract class ActionBase {
  /** Type-only kind brand, so a class of another kind cannot stand in for an action. */
  declare readonly "~kind": "action";

  /**
   * Does the work of one call. The subclass types `input` (the input schema) and the resolved output (the output
   * schema); a Refusal it throws is the call's refusal, anything else is a bug.
   */
  abstract handle(input: never, ctx: ActionContext): Promise<unknown>;
}

/** An action instance. */
export type Action = ActionBase;

/** Throws a `RangeError` when `text` is not a duration (`"72h"`, `"2m"`). */
function checkDuration(option: string, text: unknown): void {
  try {
    duration(String(text));
  } catch {
    throw new RangeError(
      `Action({ ${option} }) must be a duration such as "2m", got ${JSON.stringify(text)}`,
    );
  }
}

/** The longest an approval request may live: 30 days (ADR 0509, L-03). */
const MAX_APPROVAL_WINDOW = Duration.days(30);

/** Checks `approval` and, for a declared stage, applies its defaults (one approver, 72 hours). */
function readApproval(options: ActionOptions): boolean | ActionApproval | undefined {
  const { approval } = options;
  if (approval === undefined || typeof approval === "boolean") return approval;
  const shape = (problem: string): never => {
    throw new TypeError(`Action({ approval }) ${problem} (${options.key})`);
  };
  if (typeof approval !== "object" || approval === null)
    return shape(`is true, false or an ActionApproval, got ${JSON.stringify(approval)}`);
  const approvals = approval.approvals ?? 1;
  if (!Number.isInteger(approvals) || approvals < 1)
    shape(`needs approvals as a whole number from 1, got ${JSON.stringify(approval.approvals)}`);
  if (
    approval.permission === undefined ||
    approval.permission === null ||
    approval.permission === ""
  )
    shape("needs the permission each approver holds");
  const expiresAfter = approval.expiresAfter ?? "72h";
  let window: Duration;
  try {
    window = duration(String(expiresAfter));
  } catch {
    return shape(
      `needs expiresAfter as a duration such as "72h", got ${JSON.stringify(expiresAfter)}`,
    );
  }
  if (Duration.toMilliseconds(window) > Duration.toMilliseconds(MAX_APPROVAL_WINDOW))
    shape(`needs expiresAfter of at most 720h (30 days), got ${JSON.stringify(expiresAfter)}`);
  const { when } = approval;
  if (
    when !== undefined &&
    (typeof when !== "function" || !(when.prototype instanceof ApprovalCondition))
  )
    shape("needs `when` to be a class that extends ApprovalCondition");
  return Object.freeze({ ...approval, approvals, expiresAfter });
}

/** Checks the options of an action and applies their defaults. */
function read(options: ActionOptions) {
  const shared = readCallOptions("Action", options);
  for (const type of options.preconditions ?? [])
    if (typeof type !== "function" || !(type.prototype instanceof Precondition))
      throw new TypeError(
        `Action({ preconditions }) lists classes that extend Precondition (${options.key})`,
      );
  const idempotency = options.idempotency ?? Idempotency.Optional;
  if (!Enum.values(Idempotency).includes(idempotency))
    throw new RangeError(
      `Action({ idempotency }) takes an Idempotency, got ${JSON.stringify(idempotency)}`,
    );
  const { rateLimit, job, offline, accepts } = options;
  if (rateLimit !== undefined) {
    // Both forms read as one shape: a JavaScript caller (or a cast) can send either, both or neither (STA-3604).
    const { perMinute, max, windowSeconds, by } = rateLimit as {
      readonly perMinute?: unknown;
      readonly max?: unknown;
      readonly windowSeconds?: unknown;
      readonly by?: unknown;
    };
    if (perMinute !== undefined) {
      if (max !== undefined || windowSeconds !== undefined)
        throw new TypeError(
          `Action({ rateLimit }) takes { perMinute } or { max, windowSeconds }, not both (${options.key})`,
        );
      if (!isWholeFromOne(perMinute))
        throw new RangeError(
          `Action({ rateLimit: { perMinute } }) must be a whole number from 1, got ${JSON.stringify(perMinute)}`,
        );
    } else {
      if (!isWholeFromOne(max))
        throw new RangeError(
          `Action({ rateLimit: { max } }) must be a whole number from 1, got ${JSON.stringify(max)}`,
        );
      if (!isWholeFromOne(windowSeconds))
        throw new RangeError(
          `Action({ rateLimit: { windowSeconds } }) must be a whole number of seconds from 1, got ${JSON.stringify(windowSeconds)}`,
        );
    }
    if (by !== undefined && by !== "principal" && by !== "tenant")
      throw new RangeError(
        `Action({ rateLimit: { by } }) is "principal" or "tenant", got ${JSON.stringify(by)}`,
      );
  }
  if (job !== undefined) {
    if (!options.actors.some((actor) => actor === ActorKind.System || actor === ActorKind.Job))
      throw new TypeError(
        `Action({ job }) needs the system or job actor (${options.key}): job_without_system_actor`,
      );
    if (job.queue !== undefined && (typeof job.queue !== "string" || job.queue === ""))
      throw new TypeError(
        `Action({ job: { queue } }) needs a queue code, got ${JSON.stringify(job.queue)}`,
      );
    if (job.timeout !== undefined) checkDuration("job: { timeout }", job.timeout);
    if (job.retries !== undefined && (!Number.isInteger(job.retries) || job.retries < 0))
      throw new RangeError(
        `Action({ job: { retries } }) must be a whole number from 0, got ${job.retries}`,
      );
    if (
      job.cron !== undefined &&
      (typeof job.cron.schedule !== "string" || !CRON.test(job.cron.schedule.trim()))
    )
      throw new TypeError(
        `Action({ job: { cron: { schedule } } }) needs a five-field cron expression, got ${JSON.stringify(job.cron.schedule)}`,
      );
  }
  if (offline !== undefined) {
    if (!Enum.values(OfflineMode).includes(offline.mode))
      throw new RangeError(
        `Action({ offline: { mode } }) takes an OfflineMode, got ${JSON.stringify(offline.mode)}`,
      );
    if (!Enum.values(IdMinting).includes(offline.idMinting))
      throw new RangeError(
        `Action({ offline: { idMinting } }) takes an IdMinting, got ${JSON.stringify(offline.idMinting)}`,
      );
    if (!Enum.values(OfflinePrecondition).includes(offline.precondition))
      throw new RangeError(
        `Action({ offline: { precondition } }) takes an OfflinePrecondition, got ${JSON.stringify(offline.precondition)}`,
      );
    checkDuration("offline: { retention }", offline.retention);
    if (
      !Array.isArray(offline.onConflict) ||
      offline.onConflict.length === 0 ||
      !offline.onConflict.every((resolution) =>
        Enum.values(ConflictResolution).includes(resolution),
      )
    )
      throw new RangeError(
        `Action({ offline: { onConflict } }) lists at least one ConflictResolution (${options.key})`,
      );
    const { cap } = offline;
    if (cap !== undefined) {
      if (cap.count === undefined && cap.amount === undefined)
        throw new RangeError(
          `Action({ offline: { cap } }) needs a count, an amount or both (${options.key})`,
        );
      for (const [name, value] of [
        ["count", cap.count],
        ["amount", cap.amount],
      ] as const)
        if (value !== undefined && (!Number.isSafeInteger(value) || value < 1))
          throw new RangeError(
            `Action({ offline: { cap: { ${name} } } }) must be a whole number from 1, got ${value}`,
          );
      checkDuration("offline: { cap: { window } }", cap.window);
      if (
        cap.amountField !== undefined &&
        (typeof cap.amountField !== "string" || cap.amountField === "")
      )
        throw new TypeError(
          `Action({ offline: { cap: { amountField } } }) names an input field, got ${JSON.stringify(cap.amountField)}`,
        );
    }
  }
  if (accepts !== undefined) {
    if (typeof accepts.ruleVersion !== "string" || !RULE_VERSION_PATTERN.test(accepts.ruleVersion))
      throw new RangeError(
        `Action({ accepts: { ruleVersion } }) is dotted whole numbers such as "2.4.0", got ${JSON.stringify(accepts.ruleVersion)}`,
      );
    if (
      typeof accepts.evaluator !== "function" ||
      typeof (accepts.evaluator.prototype as { evaluate?: unknown } | undefined)?.evaluate !==
        "function"
    )
      throw new TypeError(
        `Action({ accepts: { evaluator } }) names a class with an evaluate(input, ctx) method (${options.key})`,
      );
  }
  const { effects } = options;
  if (
    effects !== undefined &&
    (!Array.isArray(effects) ||
      !effects.every((effect) => Enum.values(Effect).includes(effect)) ||
      new Set(effects).size !== effects.length)
  )
    throw new RangeError(
      `Action({ effects }) lists distinct Effect tags (${options.key}), got ${JSON.stringify(effects)}`,
    );
  const approval = readApproval(options);
  const stepUp: unknown = options.stepUp;
  const exempt =
    typeof stepUp === "object" &&
    stepUp !== null &&
    Object.keys(stepUp).length === 1 &&
    (stepUp as { exempt?: unknown }).exempt === "first-factor-enrolment";
  if (
    stepUp !== undefined &&
    !exempt &&
    !Enum.values(AssuranceLevel).includes(stepUp as AssuranceLevel)
  )
    throw new RangeError(
      `Action({ stepUp }) takes an AssuranceLevel or { exempt: "first-factor-enrolment" }, got ${JSON.stringify(stepUp)}`,
    );
  const exemptActors: unknown = options.stepUpExemptActors;
  if (
    exemptActors !== undefined &&
    (typeof stepUp !== "string" ||
      !Array.isArray(exemptActors) ||
      !exemptActors.every((kind) => STEP_UP_EXEMPTIBLE_ACTORS.includes(kind as ActorKind)) ||
      new Set(exemptActors).size !== exemptActors.length)
  )
    throw new RangeError(
      `Action({ stepUpExemptActors }) lists distinct machine kinds (${STEP_UP_EXEMPTIBLE_ACTORS.join(", ")}) beside a stepUp level (${options.key}), got ${JSON.stringify(exemptActors)}`,
    );
  if (options.structural !== undefined && typeof options.structural !== "boolean")
    throw new TypeError(
      `Action({ structural }) is true or false, got ${JSON.stringify(options.structural)}`,
    );
  const { onBehalfOf } = options;
  if (
    onBehalfOf !== undefined &&
    (typeof onBehalfOf !== "object" ||
      onBehalfOf === null ||
      typeof onBehalfOf.secondHop !== "boolean" ||
      Object.keys(onBehalfOf).length !== 1)
  )
    throw new TypeError(
      `Action({ onBehalfOf }) is { secondHop: true } or { secondHop: false } (${options.key}), got ${JSON.stringify(onBehalfOf)}`,
    );
  const { credentials } = options;
  if (credentials !== undefined && credentials !== "ignore")
    throw new RangeError(
      `Action({ credentials }) is "ignore" (${options.key}), got ${JSON.stringify(credentials)}`,
    );
  if (
    credentials === "ignore" &&
    (options.actors.length !== 1 || options.actors[0] !== ActorKind.Anonymous)
  )
    throw new TypeError(
      `Action({ credentials: "ignore" }) needs actors: [ActorKind.Anonymous] exactly (${options.key})`,
    );
  const { stream } = options;
  if (stream !== undefined && typeof stream !== "boolean")
    throw new TypeError(`Action({ stream }) is true or false, got ${JSON.stringify(stream)}`);
  const tool = options.tool ?? options.actors.includes(ActorKind.User);
  if (stream === true) {
    // A stream reaches one live caller once: nothing may queue it, replay it or hand it to a model as a tool's answer.
    const clashes = [
      ...(job === undefined ? [] : ["job"]),
      ...(offline === undefined ? [] : ["offline"]),
      ...(tool ? ["tool"] : []),
      ...(idempotency === Idempotency.Never ? [] : ["idempotency other than Never"]),
    ];
    if (clashes.length > 0)
      throw new TypeError(
        `Action({ stream: true }) takes no ${clashes.join(", ")} (${options.key}): stream_not_replayable`,
      );
  }
  const { meter } = options;
  if (meter !== undefined) {
    if (typeof meter.name !== "string" || !METER_NAME.test(meter.name))
      throw new RangeError(
        `Action({ meter: { name } }) is dotted snake_case such as "messages.sent", got ${JSON.stringify(meter.name)}`,
      );
    if (!Enum.values(MeterKind).includes(meter.kind))
      throw new RangeError(
        `Action({ meter: { kind } }) takes a MeterKind, got ${JSON.stringify(meter.kind)}`,
      );
    if (meter.kind !== MeterKind.Count && (typeof meter.field !== "string" || meter.field === ""))
      throw new TypeError(
        `Action({ meter: { field } }) names the input field a ${meter.kind} meter reads (${options.key})`,
      );
  }
  return {
    ...options,
    ...shared,
    preconditions: Object.freeze([...(options.preconditions ?? [])]),
    idempotency,
    // ADR 0360 d4, as gen derives it: an action a user can perform is a tool unless it says `tool: false`.
    tool,
    ...(effects === undefined ? {} : { effects: Object.freeze([...effects]) }),
    ...(approval === undefined ? {} : { approval }),
    intent: options.intent ?? false,
    structural: options.structural ?? false,
  };
}

/**
 * The action kind base.
 *
 * @example
 * export class CancelOrderAction extends Action({
 *   key: "order.cancel",
 *   actors: [ActorKind.User, ActorKind.Agent],
 *   tool: true,
 * }) {
 *   constructor(orders: OrderService) {
 *     super();
 *     this.orders = orders;
 *   }
 *
 *   async handle(input: CancelOrderInput, ctx: ActionContext): Promise<CancelOrderOutput> {
 *     const order = await this.orders.findOneOrFail({ id: input.orderId });
 *     await ctx.authorize(order);
 *     return CancelOrderOutput.create({ orderId: order.id, status: order.status });
 *   }
 * }
 */
export const Action = createKind("action", ActionBase, read) as (
  options: ActionOptions,
) => ActionClass;
