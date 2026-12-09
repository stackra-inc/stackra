/**
 * Stackra file contract:
 * Purpose: `ComposeStackSettings`, the parsed `targets.compose.hosts` and `targets.compose.stacks` of a root runway,
 *          with Runway's defaults filled (STA-3856 gap G1).
 * Boundary: type only; `composeStackSettingsOf` produces it from `COMPOSE_STACK_SETTINGS_SCHEMA`. Names only, never a
 *           secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0173; STA-3856.
 */
import type { z } from "zod";

import type { COMPOSE_STACK_SETTINGS_SCHEMA } from "#core/constants/compose-stack-settings-schema.constant";

/** The Compose hosts and stacks of a root runway. */
export type ComposeStackSettings = z.output<typeof COMPOSE_STACK_SETTINGS_SCHEMA>;
