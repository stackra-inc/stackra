/**
 * Stackra file contract:
 * Purpose: `DnsRunReport`, what `runDns` answers (STA-3856): the plan, its printed lines, how many changes were
 *          written (0 unless the action is `apply`), and the exit code of the command.
 * Boundary: type only; names, targets and ids.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import type { DnsPlan } from "#core/types/dns-plan.type";

/** The outcome of one `runway dns` run. */
export interface DnsRunReport {
  /** The plan the run made. */
  readonly plan: DnsPlan;

  /** The plan's lines (`dnsPlanLines`). */
  readonly lines: readonly string[];

  /** How many changes `apply` wrote. */
  readonly applied: number;

  /** 0, or 1 when `drift` found a difference. */
  readonly exitCode: number;
}
