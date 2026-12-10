/**
 * Stackra file contract:
 * Purpose: `IamDenialReason`, why `IamAccessControlDriver` denied a call (STA-3958): the reason the `iam.denied` audit
 *          entry keeps and its counter is labelled by. The caller never sees it: the refusal stays a bare
 *          `ForbiddenError`.
 * Boundary: a closed list of codes; adding one is a minor change to the audit record.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0138 (the explanation is for the
 *                     audit, never for the caller).
 */
import { Enum } from "@stackra/contracts";

/** Why IAM denied a call. */
export const IamDenialReason = Enum.of({
  /** The call names no permission: it was never registered. */
  NoPermission: "no_permission",
  /** No grant of the caller holds the permission where the call acts. */
  NoGrant: "no_grant",
  /** An API key's scopes do not cover the operation. */
  KeyScope: "key_scope",
  /** A deny rule of the tenant matched. */
  DenyRule: "deny_rule",
  /** The record's policy denied. */
  PolicyDeny: "policy_deny",
  /** The scope node the call acts in does not exist. */
  UnknownScope: "unknown_scope",
});

/** One of the codes above. */
export type IamDenialReason = Enum.Value<typeof IamDenialReason>;
