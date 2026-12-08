/**
 * Stackra file contract:
 * Purpose: `storeInviteSteps(store, invite?)`, the ordered steps of a store's invite flow for one invite, each with who
 *          takes it, the value to copy (the e-mail to invite) and whether it is done, plus the next step to show. With
 *          no invite (not connected) or a revoked one, the next step is `start`; a verified invite has none.
 * Boundary: pure; codes only. The connection UI part (`StoreAccountConnection` in `@stackra/ui`) renders the steps in
 *           the member's language; the store consoles' menu names it quotes were read from Apple's and Google's
 *           public help and are not yet tried against an account.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); STA-3666 (owner's note of 8 Dec 2026: step-by-step help with copy
 *                     buttons, like a cloud provider's connection dialog).
 */
import { MobileStore } from "@stackra/integrations/contracts";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { StoreInviteStep } from "#core/enums/store-invite-step.enum";
import type { StoreInvite } from "#core/types/store-invite.type";
import type { StoreInviteStepItem } from "#core/types/store-invite-step-item.type";

/** The member's console steps of each store, in order; the one that carries the e-mail is marked. */
const MEMBER_STEPS = {
  [MobileStore.GooglePlay]: [
    StoreInviteStep.PlayOpenUsers,
    StoreInviteStep.PlayInviteEmail,
    StoreInviteStep.PlayGrantApps,
    StoreInviteStep.PlaySendInvite,
  ],
  [MobileStore.AppStore]: [
    StoreInviteStep.AscOpenUsers,
    StoreInviteStep.AscAddAppManager,
    StoreInviteStep.AscGrantAccess,
    StoreInviteStep.AscSendInvite,
  ],
} as const;

/** The steps that carry the e-mail to copy. */
const EMAIL_STEPS: ReadonlySet<StoreInviteStep> = new Set([
  StoreInviteStep.PlayInviteEmail,
  StoreInviteStep.AscAddAppManager,
]);

/** The steps where the member grants the apps. */
const GRANT_STEPS: ReadonlySet<StoreInviteStep> = new Set([
  StoreInviteStep.PlayGrantApps,
  StoreInviteStep.AscGrantAccess,
]);

/**
 * The invite's steps and the next one.
 *
 * @param store - the store.
 * @param invite - the scope's invite for that store, if it has one.
 * @example
 * const { steps, next } = storeInviteSteps(MobileStore.AppStore, invite);
 * // next: "asc_accept_invite" once the member said the invite was sent and the platform has not accepted it
 */
export function storeInviteSteps(
  store: MobileStore,
  invite?: StoreInvite,
): { readonly steps: readonly StoreInviteStepItem[]; readonly next: StoreInviteStep | null } {
  const isPlay = store === MobileStore.GooglePlay;
  const status = invite?.status ?? StoreAccountStatus.NotConnected;
  const isVerified = status === StoreAccountStatus.Verified;
  const isSent = invite?.sentAt !== undefined || isVerified;
  const hasKey = invite?.key !== undefined || isVerified;

  // A check that still misses apps sends the member back to the grant step, so it is not done.
  const isGrantOpen =
    !isVerified && invite?.checkedAt !== undefined && invite.missingApps.length > 0;
  const steps: StoreInviteStepItem[] = MEMBER_STEPS[store].map((step) => ({
    step,
    actor: "member",
    ...(EMAIL_STEPS.has(step) && invite !== undefined ? { copy: invite.inviteEmail } : {}),
    isDone: GRANT_STEPS.has(step) ? isSent && !isGrantOpen : isSent,
  }));
  if (!isPlay)
    steps.push(
      { step: StoreInviteStep.AscAcceptInvite, actor: "platform", isDone: hasKey },
      { step: StoreInviteStep.AscCreateKey, actor: "platform", isDone: hasKey },
    );
  steps.push({ step: StoreInviteStep.CheckConnection, actor: "member", isDone: isVerified });

  return { steps: Object.freeze(steps), next: nextStep(store, invite, isSent, hasKey) };
}

/** The step to show next. */
function nextStep(
  store: MobileStore,
  invite: StoreInvite | undefined,
  isSent: boolean,
  hasKey: boolean,
): StoreInviteStep | null {
  if (invite === undefined || invite.status === StoreAccountStatus.Revoked)
    return StoreInviteStep.Start;
  if (invite.status === StoreAccountStatus.Verified) return null;
  if (store === MobileStore.GooglePlay) {
    // A check after the invite went out (or that reached some apps) still missing apps: the member adds them under
    // App permissions.
    const isInvited = isSent || invite.verifiedApps.length > 0;
    if (isInvited && invite.checkedAt !== undefined && invite.missingApps.length > 0)
      return StoreInviteStep.PlayGrantApps;
    return isSent ? StoreInviteStep.CheckConnection : StoreInviteStep.PlayOpenUsers;
  }
  if (!isSent) return StoreInviteStep.AscOpenUsers;
  if (!hasKey) return StoreInviteStep.AscAcceptInvite;
  return invite.checkedAt !== undefined && invite.missingApps.length > 0
    ? StoreInviteStep.AscGrantAccess
    : StoreInviteStep.CheckConnection;
}
