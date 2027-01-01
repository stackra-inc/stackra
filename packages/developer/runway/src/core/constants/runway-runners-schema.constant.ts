/**
 * Stackra file contract:
 * Purpose: `RUNWAY_RUNNERS_SCHEMA`, the root runway's whole `providers.runners` block: each runner the product accepts
 *          besides a GitHub Actions job (`RUNWAY_RUNNER_SCHEMA`), by the key `STACKRA_RUNNER` selects it with
 *          (ADR 0523 amendment of 2026-12-09, STA-3856).
 * Boundary: validation only; keys are lower-case kebab (`build-box`), so a key in a variable and in runway.yaml read
 *           the same. Parsed by `runnersOf`, since `providers` stays open in the root schema.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09); STA-3856.
 */
import { z } from "zod";

import { RUNWAY_RUNNER_SCHEMA } from "#core/constants/runway-runner-schema.constant";

/** A runner's key: lower-case kebab, as `STACKRA_RUNNER` names it (`build-box`). */
const RUNNER_KEY = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,62}$/, "Expected a lower-case runner key such as build-box");

/** `providers.runners`: runners by key. */
export const RUNWAY_RUNNERS_SCHEMA = z.record(RUNNER_KEY, RUNWAY_RUNNER_SCHEMA);
