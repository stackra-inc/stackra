/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ErrorState` takes: the shared state props plus the `kind` of failure, the
 *          `error` itself (its message is shown as details outside production, or in production when the app says it is safe;
 *          its stack outside production only) and a `retry` button.
 *          A route's error file renders it, and the kind `unauthenticated` is what sends the user to sign in. Given the
 *          `error` and no `title`, it reads the one error list: the catalogue's words for the kind `failureOf` sorts the
 *          error into, its one next step (`onStep`), and the reference support finds it by (`reference`).
 * Boundary: types only. An announcement is the component's: the page is a live region, so a failure that appears
 *           after a load is read out at once. `variant` is absent for the reason `EmptyStateContractProps` gives.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0313 (decisions 1 and 6); ADR 0140 (error envelope); STA-3746 (one
 *          error list, and STA-3360's reference code); WCAG 2.2 SC 4.1.3.
 */
import type { ReactNode } from "react";

import type { ErrorStateKind } from "#contracts/enums/error-state-kind.enum";
import type { FailureStep } from "#contracts/enums/failure-step.enum";
import type { FailureOptions } from "#contracts/types/failure-options.type";
import type { StateContractProps } from "#contracts/types/state-contract-props.type";

/** Props shared by the web and native `ErrorState`. */
export interface ErrorStateContractProps extends Omit<StateContractProps, "title">, FailureOptions {
  /**
   * What is the matter, in a few words: the heading a screen reader jumps to. Left out, the catalogue's words for the
   * kind of `error` are the title and, unless one is given, the description.
   */
  readonly title?: ReactNode;
  /**
   * What kind of failure screen it is: `unauthenticated`, `forbidden`, `not-found` or `unexpected`; it picks the icon.
   * Left out, it follows the kind of `error` when the words are the catalogue's, else `unexpected`.
   */
  readonly kind?: ErrorStateKind | undefined;
  /**
   * The thrown value, as caught. An `Error` or a string shows its message outside production; its stack is shown
   * outside production only. It is also what the catalogue's words, the next step and the reference are read from.
   */
  readonly error?: unknown;
  /**
   * Whether the error's message is shown. It defaults to true outside production and false in production, because a
   * server or driver message (a database or gateway error) is an internal the user must not read. An app whose error
   * carries text written for the user (a typed refusal's message) sets it to true.
   */
  readonly isMessageShown?: boolean | undefined;
  /** A button that tries again: its label in the app's language and what it runs. Left out, there is no button. */
  readonly retry?: { readonly label: string; readonly onPress: () => void } | undefined;
  /**
   * The reference support finds the failure by, shown under the message with a copy button. Defaults to the error's
   * own (the envelope's `correlationId`, a request or trace id); none is shown when there is none.
   */
  readonly reference?: string | undefined;
  /**
   * What the error's next step does (retry, reload, sign in, open settings). With it, the step's button is drawn in
   * the catalogue's words; a `retry` given as well takes the place of a retry step.
   */
  readonly onStep?: ((step: FailureStep) => void) | undefined;
}
