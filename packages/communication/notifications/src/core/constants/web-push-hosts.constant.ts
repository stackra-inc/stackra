/**
 * Stackra file contract:
 * Purpose: `WEB_PUSH_HOSTS`, the default `NotificationsConfig.webPushHosts`: the push services browsers hand out
 *          subscription endpoints on: Google's FCM (Chrome, Edge on Android, Opera), Mozilla autopush (Firefox),
 *          Apple's web push (Safari) and Microsoft's WNS (Edge on Windows).
 * Boundary: data only (exact names or `*.` wildcards, as `matchesHost` reads them). A host adds a service by overriding
 *           the config field, never by editing this list for one deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0223 (decision 1); RFC 8030.
 */

/** The push services a Web Push endpoint may name. */
export const WEB_PUSH_HOSTS: readonly string[] = Object.freeze([
  "fcm.googleapis.com",
  "*.push.services.mozilla.com",
  "*.push.apple.com",
  "*.notify.windows.com",
]);
