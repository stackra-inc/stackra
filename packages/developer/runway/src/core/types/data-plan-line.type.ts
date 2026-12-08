/**
 * Stackra file contract:
 * Purpose: `DataPlanLine`, one line of `runway data plan`: its kind, the step it belongs to, its target and what
 *          changes.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 8.
 */
import type { DataChangeKind } from "#core/enums/data-change-kind.enum";
import type { DataStep } from "#core/types/data-step.type";

/** One planned change. */
export interface DataPlanLine {
  /** What the change does to its target: create, alter, revoke, restart-required or replace-refused. */
  readonly kind: DataChangeKind;
  /** The step of the apply order this change belongs to. */
  readonly step: DataStep;
  /** What it acts on (`role pay_main_production_app`). */
  readonly target: string;
  /** What changes (`connection limit 50 -> 100`); names and settings only. */
  readonly detail: string;
  /** For `replace-refused`: the manual runbook to follow. */
  readonly runbook?: string;
}
