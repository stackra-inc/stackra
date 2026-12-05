/**
 * Stackra file contract:
 * Purpose: `statesDefault`, true when a prop's description states its default in prose ("Defaults to 3", "on by
 *          default", "`line` (the default)"), so the catalogue check can demand a structured `default` beside it.
 * Boundary: a pure function over one description; it reads words only, never types.
 * Runtime: node
 * Governing contract: STA-3297 (defaults stated only in prose become structured).
 */

/**
 * The phrases that state a default. "the default" counts only when it closes a clause or a bracket ("`line` (the
 * default)", "`menu` (the default: apply, save and manage)", "`k`, the default)"), so "Overrides the default DOM
 * element" and "the default slot" do not.
 */
const STATES_DEFAULT =
  /\bdefaults? to\b|\bby default\b|\((?:[^()]*,\s*)?(?:the )?default(?:[:,][^()]*)?\)|,? the default[,).;:]|\bis the default\b|\bthe default is\b/i;

/**
 * Whether `description` states a default in prose.
 *
 * @param description - the prop's JSDoc text.
 * @returns true when one of the default phrases occurs.
 * @example
 * statesDefault("The plot's height in pixels; 240 by default."); // true
 * statesDefault("Overrides the default DOM element."); // false
 */
export function statesDefault(description: string): boolean {
  return STATES_DEFAULT.test(description);
}
