/**
 * Stackra file contract:
 * Purpose: `AssistantIdentityProviderProps`, the props of the `AssistantIdentityProvider` in
 *          `assistant-identity-provider.tsx`.
 * Boundary: types only; the provider and both entries import it from here.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3880.
 */
import type { AssistantIdentityProviderContractProps } from "#contracts/types/assistant-identity-provider-contract-props.type";

/** Props of the AssistantIdentityProvider: the app below it and the product's assistant. */
export type AssistantIdentityProviderProps = AssistantIdentityProviderContractProps;
