/**
 * Stackra file contract:
 * Purpose: `SPEC_RETIRED_NOTICE`, the line `stackra spec gate` and `stackra spec trace` print instead of running: the
 *          spec gate and trace are retired with Figentra Flow, so the commands check nothing in 0.34.0 and are removed
 *          after it. A repository that still calls them keeps a green run for this release and is told to drop the call.
 * Boundary: data only; the two retired commands print it to stderr.
 * Runtime: node
 * Governing contract: the owner's ruling of 2026-12-04 that Flow is retired everywhere, and the spec gate with it; the
 *                     rule "no code without an answered questionnaire and a plan" stays as a written rule, with no hook
 *                     (loop 1 amendment, item A4).
 */

/** The retirement notice; `{command}` is the retired command's name. */
export const SPEC_RETIRED_NOTICE =
  "`stackra {command}` is retired: the spec gate and trace left Stackra in 0.34.0 and it checks nothing. " +
  "Remove the call; it will be removed after 0.34.0. The rule stays written: no code without an answered " +
  "questionnaire and a plan.";
