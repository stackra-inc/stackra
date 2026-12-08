/**
 * Stackra file contract:
 * Purpose: `PROD_WATCH_DEFAULTS`, what an `observability.prodWatch` block that leaves a key out gets (STA-3695): it
 *          watches production only, its timer runs every 15 minutes, and every deploy of a watched environment starts
 *          a run. Tanel's launch watch ran on exactly these settings (tanel-hq/agentic #170 and #171).
 * Boundary: data only; `prodWatchPlan` applies it, and infra-observability's `OBSERVABILITY_SCHEMA` states the same
 *           values as its zod defaults.
 * Runtime: isomorphic
 * Governing contract: ADR 0184; STA-3695.
 */
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** The production watch's defaults. */
export const PROD_WATCH_DEFAULTS = {
  /** The environments watched when the block names none. */
  environments: [RunwayEnvironment.Production] as readonly RunwayEnvironment[],
  /** How often the timer runs, in minutes. */
  everyMinutes: 15,
  /** Whether a deploy of a watched environment starts a run. */
  afterDeploy: true,
} as const;
