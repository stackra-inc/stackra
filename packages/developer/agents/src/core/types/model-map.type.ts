/**
 * Stackra file contract:
 * Purpose: `ModelMap`, `.agents/models.yaml` checked: the tiers, cheapest first, and each assistant's model per tier
 *          (`null` for the assistant's default model).
 * Boundary: type only; `modelMapOf` builds it.
 * Runtime: isomorphic
 * Governing contract: ADR 0282; STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The routing of tiers to models. */
export type ModelMap = {
  /** The tier names, cheapest first. */
  readonly tiers: readonly string[];

  /** Assistant → tier → model id, or null for the assistant's default. */
  readonly assistants: Readonly<Record<string, Readonly<Record<string, string | null>>>>;
};
