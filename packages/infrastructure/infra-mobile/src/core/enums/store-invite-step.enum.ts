/**
 * Stackra file contract:
 * Purpose: `StoreInviteStep`, the steps of the two invite-first store-account flows (the Google Play service-account
 *          invite and the App Store Connect App Manager invite), plus the two steps both share (start, check). The
 *          member takes most of them in the store's own console; the App Store flow has two the platform takes
 *          (accepting the invite and creating the scope's individual API key).
 * Boundary: an `Enum.of` value plus the type of the same name. Codes only, no prose: `storeInviteSteps` orders them
 *           for one invite and the connection UI part in `@stackra/ui` (`StoreAccountConnection`) owns the words, in
 *           every language, under the same codes.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); app-shells D14; ADR 0344 (decision 11: a step no API takes stays a
 *                     step); ADR 0231 (snake_case codes); STA-3666.
 */
import { Enum } from "@stackra/contracts";

/**
 * The invite steps.
 *
 * @example
 * const { next } = storeInviteSteps(invite);
 * if (next === StoreInviteStep.AscAcceptInvite) notifyOperator(invite); // the platform's turn
 */
export const StoreInviteStep = Enum.of({
  /** Start (or start again after a revoke): the member asks for the invite details. */
  Start: "start",
  /** Play Console: open Users and permissions. */
  PlayOpenUsers: "play_open_users",
  /** Play Console: Invite new users, with the publishing service account's e-mail (copied from the steps). */
  PlayInviteEmail: "play_invite_email",
  /** Play Console: under App permissions, add each app and allow releasing to testing tracks and production. */
  PlayGrantApps: "play_grant_apps",
  /** Play Console: send the invite (a service account is added at once; nothing to accept). */
  PlaySendInvite: "play_send_invite",
  /** App Store Connect: open Users and Access and add a user. */
  AscOpenUsers: "asc_open_users",
  /** App Store Connect: the publishing Apple Account's e-mail (copied from the steps), with the App Manager role. */
  AscAddAppManager: "asc_add_app_manager",
  /** App Store Connect: allow Certificates, Identifiers & Profiles and Generate Individual API Keys; pick the apps. */
  AscGrantAccess: "asc_grant_access",
  /** App Store Connect: send the invite, then say so here. */
  AscSendInvite: "asc_send_invite",
  /** The platform accepts the invite with its publishing Apple Account. */
  AscAcceptInvite: "asc_accept_invite",
  /** The platform creates an individual API key in the member's team and seals it for this scope only. */
  AscCreateKey: "asc_create_key",
  /** Check the connection: the store must show every app the scope named. */
  CheckConnection: "check_connection",
});

/** One of the codes above. */
export type StoreInviteStep = Enum.Value<typeof StoreInviteStep>;
