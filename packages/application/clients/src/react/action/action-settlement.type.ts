/**
 * Stackra file contract:
 * Purpose: `ActionSettlement<A>`, what `useAction`'s `onSettled` receives: the input and either the run's result
 *          (answered or queued) or its error.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import type { ActionRef } from "#core/types/action-ref.type";
import type { ActionResult } from "#core/types/action-result.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";

/** How one run of `A` ended. */
export type ActionSettlement<A extends ActionRef> =
  | {
      /** The input of the run. */
      readonly input: RefInput<A>;
      /** The run answered or was queued. */
      readonly result: ActionResult<RefOutput<A>>;
      /** Absent: the run did not fail. */
      readonly error?: undefined;
    }
  | {
      /** The input of the run. */
      readonly input: RefInput<A>;
      /** Absent: the run failed. */
      readonly result?: undefined;
      /** Why it failed: a refusal, an invalid input or a transport error. */
      readonly error: unknown;
    };
