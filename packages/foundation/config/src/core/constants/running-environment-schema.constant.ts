/**
 * Stackra file contract:
 * Purpose: `RUNNING_ENVIRONMENT_SCHEMA`, the zod field every config schema with a dev-only value carries as
 *          `environment`: the closed `StackraEnvironment` list, `dev` by default, so `refuseDevOnly` can tell a
 *          deployment from a developer machine (STA-3944).
 * Boundary: a field schema only. Its value comes from `STACKRA_ENVIRONMENT` in the runtime: the configuration class maps
 *           the field with `env: { environment: "STACKRA_ENVIRONMENT" }`, which makes it runtime-only (`buildConfig`
 *           refuses a runway or test value for it and checks the variable against the closed list, STA-2844). A typo
 *           fails config, never runs as `dev`.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (amendment of 2026-12-09); ADR 0296 (amendment 2026-11-26: the environment comes from
 *                     the runtime only); STA-2844; STA-3944.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { StackraEnvironment } from "#core/enums/stackra-environment.enum";

/** The `environment` field of a config schema with a dev-only value. */
export const RUNNING_ENVIRONMENT_SCHEMA = z
  .enum(Enum.values(StackraEnvironment))
  .default(StackraEnvironment.Dev);
