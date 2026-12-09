/**
 * Stackra file contract:
 * Purpose: `AssistantSetting`, one level of the assistant switch: on or off, and whether the level locks the ones under it.
 * Boundary: a type only; the values are the workspace's dashboard data (config, not code), the default is on.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
/** One level of the assistant switch. */
export interface AssistantSetting {
  /** Whether the assistant is on at this level. */
  readonly isEnabled: boolean;
  /** True to lock this level: a screen or field under it cannot turn the assistant the other way. */
  readonly isLocked?: boolean | undefined;
}
