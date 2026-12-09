/**
 * Stackra file contract:
 * Purpose: `SPEC_RETIRED_NOTICE`, the line `stackra spec gate` and `stackra spec trace` print instead of running: the
 *          spec gate and trace are retired with Figentra Flow, so the commands check nothing in 0.34.0 and are removed
 *          after it. A repository that still calls them keeps a green run for this release and is told to drop the call.
 *          The notice says plainly that the exit code 0 is deliberate, so nobody reads a green run as a passed check
 *          (F-13 of the 0.34.0 CLI test matrix).
 * Boundary: data only; the two retired commands print it to stderr through `writeSpecRetired` (and, in GitHub Actions,
 *           as a warning annotation).
 * Runtime: node
 * Governing contract: the owner's ruling of 2026-12-04 that Flow is retired everywhere, and the spec gate with it; the
 *                     rule "no code without an answered questionnaire and a plan" stays as a written rule, with no hook
 *                     (loop 1 amendment, item A4: a removed command keeps its old call working for one release); the
 *                     0.34.0 CLI test matrix (F-13). A published `spec-` file names no issue key (the spec phase test).
 */

/** The retirement notice; `{command}` is the retired command's name. */
export const SPEC_RETIRED_NOTICE =
  "`stackra {command}` is retired: the spec gate and trace left Stackra in 0.34.0 and this call checks nothing. " +
  "It exits 0 on purpose, so a CI job that still calls it keeps running for this one release; a green run here is " +
  "not a passed check. Remove the call; the command is removed after 0.34.0. The rule stays written: no code " +
  "without an answered questionnaire and a plan.";
