/**
 * Stackra file contract:
 * Purpose: `IAM_DENIED_AUDIT_EVENT`, the audit event of one access decision IAM denied (STA-3958): the decision record
 *          the pipeline's own `refused` entry lacks (which permission, why, in which scope), and the `iam.denied`
 *          counter labelled by reason. Queries are never audited by the pipeline, so this is a denied query's only
 *          record.
 * Boundary: a frozen definition. Every denial is counted; the share written to the trail is `AuditConfig.sampling
 *           ["iam.denied"]` when set, else this default of 1 (every denial), so an operator can lower it for a noisy
 *           deployment without a code change.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958: IAM denials are security events); ADR
 *                     0208 (decision 3).
 */
import type { AuditEventDefinition } from "@stackra/actions";

/** An access decision IAM denied. */
export const IAM_DENIED_AUDIT_EVENT: AuditEventDefinition = Object.freeze({
  name: "iam.denied",
  key: "iam.denied@1",
  sampleRate: 1,
});
