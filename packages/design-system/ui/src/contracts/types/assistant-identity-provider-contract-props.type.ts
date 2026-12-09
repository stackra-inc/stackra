/**
 * Stackra file contract:
 * Purpose: the props of the `AssistantIdentityProvider` both entries export: the app below it and the product's
 *          assistant (its mark and its words), which every assistant part below uses in place of the neutral ones (the
 *          launcher and its button, the panel's head and answers, the inline marks, the made-with marker, the status
 *          line, the draft review, the approval card and the command palette's ask row).
 * Boundary: types only. One provider serves web and native: it holds the identity and draws nothing itself.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0507 (decision 4, as amended by STA-3880).
 */
import type { ReactNode } from "react";

import type { AssistantIdentity } from "#contracts/types/assistant-identity.type";

/** Props of the `AssistantIdentityProvider`. */
export interface AssistantIdentityProviderContractProps extends AssistantIdentity {
  /** The app the provider wraps. */
  readonly children?: ReactNode;
}
