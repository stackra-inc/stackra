/**
 * Stackra file contract:
 * Purpose: `storeInviteOf(request)`, starts a scope's invite-first store account: checks the publishing identity the
 *          member will invite and the apps the scope names, and returns the `invited` record the caller keeps. For
 *          Play the identity is the scope's own publishing service account (`playServiceAccountEmail`); for the App
 *          Store it is the platform's publishing Apple Account, which the member adds as App Manager.
 * Boundary: pure; ids and the platform's own e-mails only. It calls no store and stores nothing: the caller keeps the
 *           record in the running scope's own store. Starting again after a revoke is a new record.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); app-shells D14; STA-3666 (owner's note of 8 Dec 2026).
 */
import { MobileStore } from "@stackra/integrations/contracts";
import type { RunwayIssue } from "@stackra/runway";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import type { StoreInvite } from "#core/types/store-invite.type";

/** An Android package name: two or more dot-separated segments, each a letter then letters, digits or underscores. */
const PACKAGE_NAME = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;

/** An iOS bundle id: two or more dot-separated segments of letters, digits and hyphens. */
const BUNDLE_ID = /^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

/** A Google service account's e-mail. */
const SERVICE_ACCOUNT =
  /^[a-z][a-z0-9-]{4,28}[a-z0-9]@[a-z][a-z0-9-]{4,28}[a-z0-9]\.iam\.gserviceaccount\.com$/;

/** An e-mail address (the Apple Account's sign-in name). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * A new invite for one store.
 *
 * @param request - the store, the running scope, the publishing identity's e-mail, the apps, the member and the time.
 * @throws MobileInfraInvalidError naming each bad field: an empty scope or member, an e-mail that is not the store's
 *         kind, no app, an app id of the wrong shape, or an app named twice.
 * @example
 * storeInviteOf({
 *   store: MobileStore.GooglePlay,
 *   scopeId: "scp_acme",
 *   inviteEmail: playServiceAccountEmail({ accountId: "pub-scp-acme", projectId: "acme-publish" }),
 *   apps: ["com.acme.field"],
 *   addedBy: "usr_sara",
 *   at: new Date(),
 * }); // { status: "invited", missingApps: ["com.acme.field"], … }
 */
export function storeInviteOf(request: {
  readonly store: MobileStore;
  readonly scopeId: string;
  readonly inviteEmail: string;
  readonly apps: readonly string[];
  readonly addedBy: string;
  readonly at: Date;
}): StoreInvite {
  const isPlay = request.store === MobileStore.GooglePlay;
  const issues: RunwayIssue[] = [];
  if (request.scopeId.trim() === "") issues.push({ path: "scopeId", message: "the running scope" });
  if (request.addedBy.trim() === "") issues.push({ path: "addedBy", message: "the member" });
  if (!(isPlay ? SERVICE_ACCOUNT : EMAIL).test(request.inviteEmail))
    issues.push({
      path: "inviteEmail",
      message: isPlay
        ? "the publishing service account's e-mail (…@<project>.iam.gserviceaccount.com)"
        : "the publishing Apple Account's e-mail",
    });
  if (request.apps.length === 0)
    issues.push({ path: "apps", message: "name at least one app to publish" });
  request.apps.forEach((app, index) => {
    if (!(isPlay ? PACKAGE_NAME : BUNDLE_ID).test(app))
      issues.push({
        path: `apps.${index}`,
        message: isPlay ? "an Android package name" : "an iOS bundle id",
      });
    else if (request.apps.indexOf(app) !== index)
      issues.push({ path: `apps.${index}`, message: "named twice" });
  });
  if (issues.length > 0) throw new MobileInfraInvalidError("the store-account invite", issues);
  return {
    store: request.store,
    scopeId: request.scopeId,
    status: StoreAccountStatus.Invited,
    inviteEmail: request.inviteEmail,
    apps: Object.freeze([...request.apps]),
    verifiedApps: Object.freeze([]),
    missingApps: Object.freeze([...request.apps]),
    claimedApps: Object.freeze([]),
    addedBy: request.addedBy,
    invitedAt: request.at.toISOString(),
  };
}
