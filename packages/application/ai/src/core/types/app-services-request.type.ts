/**
 * Stackra file contract:
 * Purpose: `AppServicesRequest`, the body of one call of the hosting platform's app-services AI route: the text
 *          conversation, the model tier, the optional system instruction and the output cap.
 * Boundary: a type only; `appServicesRequest` builds it from an AI SDK call.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635.
 */
/** The body of one route call. */
export interface AppServicesRequest {
  /** The conversation, oldest turn first, text parts only. */
  readonly messages: readonly {
    readonly id: string;
    readonly role: "user" | "assistant";
    readonly parts: readonly { readonly type: "text"; readonly text: string }[];
  }[];

  /** The platform's model tier (`fast`, `smart`). */
  readonly tier: string;

  /** The app's instruction, placed before the conversation. */
  readonly system?: string;

  /** The most output tokens the answer may take (at most 8192). */
  readonly maxOutputTokens?: number;
}
