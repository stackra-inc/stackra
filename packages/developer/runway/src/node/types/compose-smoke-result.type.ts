/**
 * Stackra file contract:
 * Purpose: `ComposeSmokeResult`, what the no-network smoke of `stackra runway compose smoke` (and the first step of
 *          `up`) proved: whether the image refused to start without its variables, and the `/healthz` answer it gave
 *          with no network, after how long.
 * Boundary: type only; no secret (the smoke never uses one).
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 (the image boots with no network before anything else);
 *                     questionnaire Z6 and X4 check 10.
 */

/** The no-network smoke's findings. */
export type ComposeSmokeResult = {
  /** The image id smoked. */
  readonly image: string;
  /** `refused` when it exited without its variables (fail closed); `skipped` when it needs none. */
  readonly withoutVariables: "refused" | "skipped";
  /** The `/healthz` status and body the image answered with no network. */
  readonly healthz: string;
  /** Seconds from start to the first good `/healthz`. */
  readonly seconds: number;
  /** With one image per member: each member's own result, the route it was checked on included. */
  readonly services?: Readonly<
    Record<string, { readonly image: string; readonly path: string; readonly answer: string }>
  >;
};
