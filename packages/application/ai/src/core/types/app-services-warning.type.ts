/**
 * Stackra file contract:
 * Purpose: `AppServicesWarning`, a warning a call through the app-services AI route answers with, in the AI SDK
 *          v4 shape: a setting the route does not carry (`unsupported`) or carries changed (`compatibility`).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
/** A call warning. */
export interface AppServicesWarning {
  /** `unsupported` when the setting is dropped, `compatibility` when it is changed. */
  readonly type: "unsupported" | "compatibility";

  /** The call setting (`temperature`, `maxOutputTokens`). */
  readonly feature: string;

  /** What happened to it, when there is more to say. */
  readonly details?: string;
}
