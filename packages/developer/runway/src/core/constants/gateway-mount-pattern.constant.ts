/**
 * Stackra file contract:
 * Purpose: `GATEWAY_MOUNT_PATTERN`, the shape of a mount, the path prefix a service is reached under through the
 *          product's API gateway (`/billing`): `/`, or slash-separated path segments of URL-safe characters with no
 *          trailing slash. It is the rule Workers for Platforms bundle mode uses for its members' mounts (STA-3622,
 *          `/<key>` by default there too), so a service has one address scheme whichever way the app ships.
 * Boundary: data only; the gateway matches mounts as the bundle does (longest prefix wins, the mount is stripped before
 *           the service sees the path).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827; STA-3622 (bundle mode mounts).
 */

/** A mount: `/`, or slash-separated path segments with no trailing slash. */
export const GATEWAY_MOUNT_PATTERN = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;
