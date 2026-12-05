/**
 * Stackra file contract:
 * Purpose: `UiDescribeOptions`, how `readUiComponent` narrows a component's record for `ui_describe`: one platform,
 *          some parts, one section.
 * Boundary: a type only (ADR 0305).
 * Runtime: node
 * Governing contract: STA-3297 (ask 4; review M7).
 */

/** Filters of one `ui_describe` call. */
export interface UiDescribeOptions {
  /** Keep only this platform's API. */
  readonly platform?: "react" | "native";
  /** Keep only these parts of the API (`["Sidebar", "Sidebar.Menu"]`), compared without case. */
  readonly parts?: readonly string[];
  /** `summary` (no guidance, no API), `guidance` (no API) or `api` (the import lines and the API only). */
  readonly section?: "summary" | "guidance" | "api";
}
