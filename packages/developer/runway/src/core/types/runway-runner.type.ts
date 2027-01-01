/**
 * Stackra file contract:
 * Purpose: `RunwayRunner`, one parsed entry of the root runway's `providers.runners`, plus its key: the vault that
 *          vouches for the machine, the identity it must log in as, the credential file's path and the environments
 *          it is accepted for.
 * Boundary: a type only, derived from `RUNWAY_RUNNER_SCHEMA` so the two never drift; no credential.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09); STA-3856.
 */
import type { z } from "zod";

import type { RUNWAY_RUNNER_SCHEMA } from "#core/constants/runway-runner-schema.constant";

/** One runner the product accepts, with the key `STACKRA_RUNNER` selects it by. */
export type RunwayRunner = z.output<typeof RUNWAY_RUNNER_SCHEMA> & {
  /** The runner's key under `providers.runners` (`build-box`). */
  readonly key: string;
};
