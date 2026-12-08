/**
 * Stackra file contract:
 * Purpose: `playServiceAccountEmail({ accountId, projectId })`, the e-mail of a scope's Google Play publishing
 *          service account (`<accountId>@<projectId>.iam.gserviceaccount.com`), the address the member invites in Play
 *          Console. The product keeps one such account per scope in its own Google Cloud project: Play package names
 *          are public, so only an account no other scope was given proves the grant is this scope's.
 * Boundary: pure: builds and checks the address from the scope's account id and the project id. It creates no service
 *           account and reads no key; the operator creates the scope's account (the Google Play Android Developer API
 *           turned on in that project) and seals its key per scope, known by vault name only.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666 (owner's note of 8 Dec 2026: the product owns one publishing
 *                     service account; nothing secret is exchanged); Google Cloud IAM naming rules.
 */
import type { RunwayIssue } from "@stackra/runway";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";

/** A service account id: 6 to 30 characters, lower-case letters, digits and hyphens, a letter first, no hyphen last. */
const ACCOUNT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

/** A Google Cloud project id: the same shape (a domain-scoped id, `example.com:proj`, is not offered). */
const PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

/**
 * The publishing service account's e-mail.
 *
 * @param ids - the scope's service account id and the Google Cloud project id it lives in.
 * @throws MobileInfraInvalidError naming `accountId` or `projectId` when either breaks Google's naming rules.
 * @example
 * playServiceAccountEmail({ accountId: "publisher", projectId: "acme-publish" });
 * // "publisher@acme-publish.iam.gserviceaccount.com"
 */
export function playServiceAccountEmail(ids: {
  readonly accountId: string;
  readonly projectId: string;
}): string {
  const issues: RunwayIssue[] = [];
  if (!ACCOUNT_ID.test(ids.accountId))
    issues.push({
      path: "accountId",
      message: "6 to 30 lower-case letters, digits or hyphens, starting with a letter",
    });
  if (!PROJECT_ID.test(ids.projectId))
    issues.push({
      path: "projectId",
      message: "6 to 30 lower-case letters, digits or hyphens, starting with a letter",
    });
  if (issues.length > 0) throw new MobileInfraInvalidError("the Play publishing account", issues);
  return `${ids.accountId}@${ids.projectId}.iam.gserviceaccount.com`;
}
