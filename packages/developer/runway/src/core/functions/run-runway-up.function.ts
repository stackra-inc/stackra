/**
 * Stackra file contract:
 * Purpose: `runRunwayUp(options)`, the orchestrator of `runway up <env> --product <key>` (STA-3856): it takes a
 *          product from nothing to live by running each stage in `RUNWAY_UP_STAGE_NAMES` order:
 *          1. it checks the stage list (one stage per name, in order) and the flags (`--from` and `--only` name a stage,
 *             not both), and refuses a production run without the owner's `--confirm <product>-production`, before any
 *             stage runs;
 *          2. a plan run (`--names` / `--plan`) asks each selected stage for the names it would create and lists them,
 *             changing nothing and writing no state; a stage whose plan throws is listed as failed (exit 1) and the
 *             other stages still plan;
 *          3. a run picks its first stage: `--only` and `--from` name it; otherwise it resumes from the stage the last
 *             run stopped at (the resume file's `stoppedAt`), or starts at the first stage when the last run finished;
 *             stages before it are `kept`;
 *          4. each stage is applied, then verified when the apply answered `done`; a thrown error is the stage's
 *             `failed`, with its message; the resume file is written after every stage, so a crash loses at most the
 *             stage that was running;
 *          5. the run stops at the first stage that failed, waits for the owner (`waiting`, the DNS records), or is
 *             unavailable in this version (unless `--skip-unavailable`, which records it and goes on), and keeps that
 *             stage as `stoppedAt`, so the next run resumes from it.
 *          The report has one row per stage, where the run stopped, what to do next, and the exit code: 0 all done, 3
 *          waiting for the owner, 1 failed or unavailable.
 * Boundary: no I/O of its own beyond the store and the stages it is given; lines go to `context.log`. Names only: a
 *           stage's detail and names never carry a value, and an error's message is the stage's own.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-09 ("runway run should handle all e2e"); STA-3856; ADR 0352 (decision 3).
 */
import { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { RunwayUpContext } from "#core/types/runway-up-context.type";
import type { RunwayUpOptions } from "#core/types/runway-up-options.type";
import type { RunwayUpReport } from "#core/types/runway-up-report.type";
import type { RunwayUpRow } from "#core/types/runway-up-row.type";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStageRecord } from "#core/types/runway-up-stage-record.type";
import type { RunwayUpStageResult } from "#core/types/runway-up-stage-result.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import type { RunwayUpState } from "#core/types/runway-up-state.type";

/** The confirmation word a production run needs: `<product>-production`, typed by the owner. */
function productionWord(product: string): string {
  return `${product}-production`;
}

/** Checks the stage list and the flags; throws before any stage runs. */
function check(options: RunwayUpOptions): void {
  const names = options.stages.map((stage) => stage.name);
  if (names.join(",") !== RUNWAY_UP_STAGE_NAMES.join(","))
    throw new RunwayInvalidError("runway up", [
      {
        path: "stages",
        message: `expected one stage per name in the order ${RUNWAY_UP_STAGE_NAMES.join(", ")}, got ${names.join(", ")}`,
      },
    ]);
  if (options.from !== undefined && options.only !== undefined)
    throw new RunwayInvalidError("runway up", [
      { path: "--from, --only", message: "give one of them, not both" },
    ]);
  const { context } = options;
  // A plan changes nothing, so only a run needs the owner's word for production.
  if (
    context.production &&
    !options.plan &&
    context.confirmation !== productionWord(context.product)
  )
    throw new RunwayUnresolvedError(
      `production needs the owner's confirmation: rerun with --confirm ${productionWord(context.product)}`,
    );
}

/** The index the run starts at. */
function startOf(options: RunwayUpOptions, state: RunwayUpState | undefined): number {
  const name = options.only ?? options.from ?? state?.stoppedAt;
  return name === undefined ? 0 : RUNWAY_UP_STAGE_NAMES.indexOf(name);
}

/** The stage's apply, then its verify when the apply answered `done`; an error is the stage's `failed`. */
async function runStage(
  stage: RunwayUpStage,
  context: RunwayUpContext,
): Promise<RunwayUpStageResult> {
  try {
    const applied = await stage.apply(context);
    if (applied.status !== "done") return applied;
    const verified = await stage.verify(context);
    // The verify's sentence explains a failure; a pass keeps the apply's sentence and names.
    return verified.status === "done" ? applied : verified;
  } catch (error) {
    return { status: "failed", detail: error instanceof Error ? error.message : String(error) };
  }
}

/** What to do after a run that stopped at `stage` with `result`. */
function nextOf(stage: RunwayUpStage, result: RunwayUpStageResult): string {
  if (result.status === "waiting")
    return `the owner applies the records above, then rerun with --dns-applied (resumes from ${stage.name})`;
  if (result.status === "unavailable")
    return `${stage.name} needs a Runway release with ${stage.gap ?? "this stage"}; rerun after upgrading (resumes from ${stage.name}), or pass --skip-unavailable to go past it`;
  return `fix the cause above and rerun (resumes from ${stage.name})`;
}

/**
 * Runs `runway up`.
 *
 * @throws RunwayInvalidError when the stage list is not one stage per name in order, or both `--from` and `--only`
 *         are given; RunwayUnresolvedError for a production run without `--confirm <product>-production`.
 * @example
 * const report = await runRunwayUp({ stages, context, store, plan: false });
 * report.exitCode; // 3 when the DNS records wait for the owner
 */
export async function runRunwayUp(options: RunwayUpOptions): Promise<RunwayUpReport> {
  check(options);
  const { stages, store, plan } = options;
  const { product, environment, log } = options.context;
  const now = options.now ?? (() => new Date());
  const before = await store.read(product, environment);
  const records: Partial<Record<RunwayUpStageName, RunwayUpStageRecord>> = { ...before?.stages };
  const context: RunwayUpContext = {
    ...options.context,
    previous: (name) => records[name],
  };
  // A plan lists from the first stage (or the one named); it never resumes, since it writes no state.
  const first = startOf(options, plan ? undefined : before);
  const last = options.only === undefined ? stages.length - 1 : first;
  const rows: RunwayUpRow[] = [];
  let stopped: { readonly stage: RunwayUpStage; readonly result: RunwayUpStageResult } | undefined;
  let skippedUnavailable: RunwayUpStage | undefined;

  for (const [index, stage] of stages.entries()) {
    const base = {
      stage: stage.name,
      title: stage.title,
      ...(stage.gap === undefined ? {} : { gap: stage.gap }),
    };
    if (index < first || index > last) {
      // Before the start: a stage an earlier run finished is kept; after `--only`, or after a stop, it is pending.
      const kept = index < first && options.only === undefined ? records[stage.name] : undefined;
      rows.push(
        kept === undefined || plan
          ? { ...base, status: "pending", detail: "" }
          : { ...base, status: "kept", detail: kept.detail },
      );
      continue;
    }
    if (stopped !== undefined) {
      rows.push({ ...base, status: "pending", detail: "" });
      continue;
    }
    log(
      `▸ ${index + 1}/${stages.length} ${stage.name}: ${stage.title}${stage.gap === undefined ? "" : ` (${stage.gap})`}`,
    );
    if (plan) {
      if (!stage.available) {
        const detail = `not available in this version (${stage.gap ?? "not landed"})`;
        log(`  ${detail}`);
        rows.push({ ...base, status: "unavailable", detail, names: [] });
        continue;
      }
      try {
        const names = await stage.plan(context);
        for (const name of names) log(`  ${name}`);
        rows.push({ ...base, status: "planned", detail: `${names.length} name(s)`, names });
      } catch (error) {
        // A plan that cannot read its declaration is listed as failed; the other stages still plan.
        const detail = error instanceof Error ? error.message : String(error);
        log(`  failed: ${detail}`);
        rows.push({ ...base, status: "failed", detail, names: [] });
      }
      continue;
    }
    const result = await runStage(stage, context);
    log(`  ${result.status}: ${result.detail}`);
    records[stage.name] = { ...result, at: now().toISOString() };
    rows.push({ ...base, status: result.status, detail: result.detail });
    const stops =
      result.status === "failed" ||
      result.status === "waiting" ||
      (result.status === "unavailable" && options.skipUnavailable !== true);
    if (stops) stopped = { stage, result };
    else if (result.status === "unavailable") skippedUnavailable ??= stage;
    // The resume point: the stage that stopped, else the first unavailable stage passed over, else none; an `--only`
    // run that went through keeps the earlier resume point, unless it was this very stage.
    const earlier =
      options.only !== undefined && before?.stoppedAt !== stage.name
        ? before?.stoppedAt
        : undefined;
    const stoppedAt = stopped?.stage.name ?? skippedUnavailable?.name ?? earlier;
    await store.write({
      version: 1,
      product,
      environment,
      ...(stoppedAt === undefined ? {} : { stoppedAt }),
      stages: records,
      updatedAt: now().toISOString(),
    });
  }

  if (plan)
    return {
      product,
      environment,
      mode: "plan",
      rows,
      exitCode: rows.some((row) => row.status === "failed") ? 1 : 0,
    };
  const halt =
    stopped ??
    (skippedUnavailable === undefined
      ? undefined
      : { stage: skippedUnavailable, result: { status: "unavailable" as const, detail: "" } });
  if (halt === undefined) return { product, environment, mode: "apply", rows, exitCode: 0 };
  return {
    product,
    environment,
    mode: "apply",
    rows,
    stoppedAt: halt.stage.name,
    next: nextOf(halt.stage, halt.result),
    exitCode: halt.result.status === "waiting" ? 3 : 1,
  };
}
