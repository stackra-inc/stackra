/**
 * Stackra file contract:
 * Purpose: `ModelRefusal`, why a model provider ended an agent run: the provider was unavailable (no answer, a timeout,
 *          a rate limit, 408, 409 or a 5xx status) or refused the call (any other 4xx status, the owner's cap
 *          included). The runtime stores the code as the failed run's `errorCode` instead of the bare `error`.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). The code carries no status text, body, prompt or answer,
 *           so it is safe to show to the tenant.
 * Runtime: isomorphic
 * Governing contract: ADR 0100 (decision 9: runs hold codes); ADR 0156 (decision 2: provider drivers); STA-3962.
 */
import { Enum } from "@stackra/contracts";

/**
 * Why a model provider ended a run.
 *
 * @example
 * if (run.errorCode === ModelRefusal.ProviderUnavailable) offerARetry();
 */
export const ModelRefusal = Enum.of({
  /** The provider could not be reached, timed out, rate limited the call, or answered 408, 409 or a 5xx status. */
  ProviderUnavailable: "provider_unavailable",
  /** The provider refused the call with another 4xx status (a bad request, a credential, the owner's cap). */
  ProviderRefused: "provider_refused",
});

/** One of the codes above. */
export type ModelRefusal = Enum.Value<typeof ModelRefusal>;
