/**
 * Stackra file contract:
 * Purpose: `signInWithProviderNatively`, the Expo half of the native sign-in handoff (STA-3684): makes a PKCE verifier
 *          and its S256 challenge, opens the BFF's `login?client=native&challenge=…` (with the provider's scope, when
 *          one is chosen) in an auth session that waits for the app's verified link, reads the one-time `code` off the
 *          link it comes back on, and exchanges code and verifier at `POST <bff>/exchange` through `outboundFetch`
 *          (bounded by `options.timeout`, the auth-path 5 seconds by default, and sent once), which sets the session
 *          cookie on the app's own fetch and answers the user.
 * Boundary: the app's link comes from app config (`BffConfig.nativeCallbackUrl` on the server, the same https link
 *           here), never typed by a user. The verifier never leaves the device except in the exchange body; the code
 *           and the verifier are never logged. A closed session answers `undefined`; a link without a code, an error
 *           on the link or a refused exchange throws `SignInCancelledError`, so the sign-in screen shows its one
 *           message; an exchange that does not answer in time throws the transport's `RequestTimedOutError` (or
 *           `UpstreamUnreachableError` offline), which the screen shows as a retryable failure. `expo-web-browser` is an optional peer of the `./native` entry.
 * Runtime: react-native
 * Governing contract: STA-3684; RFC 7636; ADR 0206 (decision 8); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { OUTBOUND_DEFAULTS, outboundFetch } from "@stackra/transport";
import { openAuthSessionAsync } from "expo-web-browser";

import type { SessionUser } from "#contracts/index";
import { SignInCancelledError } from "#core/errors/sign-in-cancelled.error";
import { codeChallengeOf } from "#core/functions/code-challenge-of.function";
import { randomToken } from "#core/functions/random-token.function";
import type { NativeProviderSignIn } from "#native/types/native-provider-sign-in.type";

/**
 * Signs in through the browser handoff; the signed-in user, or `undefined` when the user closed the session.
 *
 * @throws SignInCancelledError when the provider or the exchange refused the sign-in.
 * @throws RequestTimedOutError when the exchange does not answer within `options.timeout`.
 * @throws UpstreamUnreachableError when the BFF cannot be reached.
 * @example
 * const user = await signInWithProviderNatively({
 *   bff: "https://api.acme.example/api/auth",
 *   callbackUrl: "https://app.acme.example/auth/callback",
 *   scope: externalSignIn(SocialProvider.Google, identity).scope,
 * });
 */
export async function signInWithProviderNatively(
  options: NativeProviderSignIn,
): Promise<SessionUser | undefined> {
  const verifier = randomToken();
  const start = new URL(`${options.bff.replace(/\/$/, "")}/login`);
  start.searchParams.set("client", "native");
  start.searchParams.set("challenge", await codeChallengeOf(verifier));
  if (options.scope !== undefined && options.scope !== "")
    start.searchParams.set("scope", options.scope);
  const result = await openAuthSessionAsync(start.toString(), options.callbackUrl);
  if (result.type !== "success") return undefined;
  const code = new URL(result.url).searchParams.get("code");
  if (code === null || code === "") throw SignInCancelledError.create();
  const response = await outboundFetch(`${options.bff.replace(/\/$/, "")}/exchange`, {
    name: "identity.native_exchange",
    // The app's configured wait; the auth-path default when it passes none.
    timeout: options.timeout ?? OUTBOUND_DEFAULTS.authTimeout,
    // Only set when given, so the app's global fetch (read per call) stays the terminal.
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    method: "POST",
    credentials: "include",
    headers: {
      "content-type": "application/json",
      [options.csrfHeader ?? "x-stackra-csrf"]: "1",
    },
    body: JSON.stringify({ code, verifier }),
  });
  if (!response.ok) throw SignInCancelledError.create();
  const body = (await response.json()) as { readonly user: SessionUser };
  return body.user;
}
