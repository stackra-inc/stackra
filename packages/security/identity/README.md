# @stackra/identity

Stackra identity, provider-neutral over ZITADEL (ADR 0206): how a client signs in (the BFF's HttpOnly cookie session
on the web, the authorization-code flow with PKCE in the system browser on desktop and mobile), the session every
screen reads, and the claims mapping that turns a provider's token into a Stackra user. Stackra builds no login UI
(ADR 0268 R3): the provider's hosted sign-in is used.

**Tier:** `tier:lib` (`packages/security/identity`). Entries `.`, `./contracts`, `./desktop`, `./native`, `./node`, `./react` and
`./testing`. Depends on `@stackra/actions` (the `./node` actions), `@stackra/clients`, `@stackra/config`, `@stackra/container`, `@stackra/contracts`, `@stackra/database` (the account deletion store), `@stackra/errors`,
`@stackra/iam`, `@stackra/privacy` (the erasure event the `./node` listener handles, and the erasure job and hold check account deletion uses), `@stackra/query` (the offline stores' session port), `@stackra/queue` and `@stackra/scheduler` (the account deletion job's generated registration), `@stackra/scope`, `@stackra/storage`,
`@stackra/support` (`ageOn`, `crc32`), `@stackra/tenancy`, `@stackra/transport`, `@stackra/validation` and zod; React is an optional peer of `./react`, vitest of `./testing`.

## What is here

| Entry         | Symbol                                                                                                                        | Use                                                                                            |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `.`           | `IdentityConfig`                                                                                                              | the configuration (key `identity`): flow per target, device client, scopes, idle rule          |
| `.`           | `IdentityConfig$`                                                                                                             | the shipped schema a member's generated override extends                                       |
| `.`           | `AuthFlow`                                                                                                                    | `bff`, `pkce`                                                                                  |
| `.`           | `SessionStatus`                                                                                                               | `loading`, `signed_in`, `signed_out`, `revoked`                                                |
| `.`           | `SessionService`                                                                                                              | the client's session: state, listeners, sign-in, sign-out, idle rule                           |
| `.`           | `BffSessionStoreDriver`                                                                                                       | the web's session: the BFF and its cookie                                                      |
| `.`           | `PkceSessionStoreDriver`                                                                                                      | the device's session: PKCE, tokens in the `secrets` storage area                               |
| `.`           | `MemorySessionStoreDriver`                                                                                                    | tests and previews                                                                             |
| `.`           | `SessionClientSessionDriver`                                                                                                  | `@stackra/clients`' `ClientSession`: the bearer token and `X-Scope-Path`                       |
| `.`           | `SessionOfflineSessionDriver`                                                                                                 | `@stackra/query`'s `OfflineSession`: revoked and signed-in signals, the local sign-out         |
| `.`           | `MemoryIdentityResolverDriver`                                                                                                | the contracts' `IdentityResolver` over principals in memory                                    |
| `.`           | `IDENTITY_CLAIMS`, `sessionUserOf`                                                                                            | the Stackra claim names, and claims to a `SessionUser`                                         |
| `.`           | `SignInCancelledError`, `SessionRevokedError`                                                                                 | refusals                                                                                       |
| `./contracts` | `SessionStore`                                                                                                                | the port of a flow (`load`, `signIn`, `signOut`, `accessToken`)                                |
| `./contracts` | `SignInBrowser`                                                                                                               | the platform step of PKCE: open the hosted sign-in, hand back the redirect                     |
| `./contracts` | `SessionUser`                                                                                                                 | the signed-in user: id, address, name, permissions, memberships                                |
| `.`           | `assuranceOf`, `requireAssurance`, `stepUpSignIn`, `StepUpRequiredError`                                                      | step-up: the session's level and age, the refusal, the re-authentication                       |
| `.`           | `signInProvidersOf`, `externalSignIn`                                                                                         | a market's external sign-in providers (pack data) and the hint that sends sign-in there        |
| `.`           | `StaffPinService`, `StorageStaffPinStoreDriver`, `MemoryStaffPinStoreDriver`                                                  | staff PIN quick-switch and manager override on a shared device                                 |
| `.`           | `ApiKeyKind`, `mintApiKey`, `parseApiKey`, `checkPublishableKey`, `isOriginAllowed`                                           | secret and publishable keys; the origin-bound Storefront key                                   |
| `.`           | `ApiKeyVerifierService`, `hashApiKey`, `MemoryApiKeyStoreDriver`                                                              | the gateway's verification of a key by its hash, over the `ApiKeyStore` port                   |
| `.`           | `ConfigServicePrincipalsDriver`, `ServicePrincipalsConfig`                                                                    | the `ServicePrincipals` port from config: the callers a service accepts, by token subject      |
| `.`           | `ZitadelServiceTokensDriver`, `ClientCredentialsServiceTokensDriver`, `ServiceTokensConfig`                                   | the `ServiceTokens` port: this service's own token per project audience (Web Crypto, cached)   |
| `.`           | `ZitadelIdpAdminDriver`, `MemoryIdpAdminDriver`, `IdpAdminConfig`                                                             | the `IdpAdmin` port: users, machine users, sessions, device flow, login policy, methods        |
| `.`           | `signInWithPasskey`, `registerPasskey`                                                                                        | a `Passkeys` driver wired to the passkey actions (the client half)                             |
| `./node`      | `BffService`, `BffConfig`, `BffOptions`, `BffConfig$`                                                                         | the BFF's login, callback, session and logout routes with server-side sign-out                 |
| `./node`      | `ChallengePasskeyAction`, `VerifyPasskeyAction`, `RegisterPasskeyAction`, `ConfirmPasskeyAction`                              | passkey sign-in and registration over `IdpAdmin`, served by the BFF                            |
| `./node`      | `EndErasedSubjectSessionsListener`                                                                                            | ends an erased subject's provider sessions and removes its user on `SubjectErased`             |
| `./node`      | `ZitadelAuthEventsService`                                                                                                    | ZITADEL's signed auth events (sign-in, MFA, lockout, sign-out) into the audit hash chain       |
| `./contracts` | `IdpAuthEvent`                                                                                                                | the auth events the audit chain keeps                                                          |
| `./node`      | `ListMySessionsQuery` (each session a `SessionLine`), `EndMySessionAction`, `EndAllMySessionsAction`, `EndUserSessionsAction` | where you are signed in and sign out everywhere, yours or (admin) another user's; see below    |
| `./node`      | `DeleteMyAccountAction`, `CancelAccountDeletionAction`, `ShowAccountDeletionQuery`, `EraseDueAccountsAction`                  | in-app account deletion with a grace period (App Store 5.1.1(v), Play); see below              |
| `./node`      | `BootstrapOperatorAction`, `OperatorPermissions`, `BootstrapOperatorInput`, `BootstrapOperatorOutput`                         | an environment's first operator, by email, once (`stackra ops bootstrap-operator`); see below  |
| `./node`      | `SetLoginPolicyAction`, `ShowLoginPolicyQuery`, `LoginPolicyPermissions`, `LoginPolicyOutput`                                 | a tenant's login policy: force MFA, the methods, factors and providers; audited; see below    |
| `./contracts` | `IdpOrganizations`, `LoginPolicyRejection`                                                                                    | the host's scope-to-organisation port; why a login policy is refused                           |
| `.`           | `MemoryIdpOrganizationsDriver`, `loginPolicyRejectionOf`, `LoginPolicyRejectedError`                                          | the mapping in memory; the lock-out checks and their refusal                                   |
| `./node`      | `PostgresAccountDeletionsDriver`, `CreateAccountDeletionsMigration`                                                           | the durable store, `identity.account_deletions`, per tenant partition                          |
| `.`           | `AccountDeletionScheduled`, `AccountDeletionCancelled`, `AccountDeletionStarted`, `MemoryAccountDeletionsDriver`              | `identity.account_deletion.{scheduled,cancelled,started}.v1`; the store in memory              |
| `./contracts` | `AccountDeletions`, `AccountDeletion`, `AccountDeletionState`                                                                 | the store of scheduled deletions; what the calls answer                                        |
| `.`           | `IdentityStoresConfig`, `IdentityStoresConfig$`, `IdentityStoresOptions` | the identity store drivers (`identity.identity_stores`); `memory` is refused outside dev and test |
| `./node`      | `PostgresApiKeyStoreDriver`, `PostgresServicePrincipalsDriver`, `PostgresAutomationPrincipalsDriver` and their migrations | the `postgres` stores: `identity.api_keys`, `identity.service_principals`, `identity.automation_principals` |
| `./react`     | `useAccountDeletion`                                                                                                          | the settings section: the date, request, cancel                                                |
| `./native`    | `useAccountDeletionSheet`                                                                                                     | the same with the device's biometric check before a request                                    |
| `.`           | `MemoryAutomationPrincipalsDriver`                                                                                            | the `AutomationPrincipals` port in memory: one principal per automation (ADR 0153)             |
| `.`           | `GuardianActingService`, `MemoryGuardianshipDriver`                                                                           | a guardian acting for a minor, after the relationship check                                    |
| `.`           | `VerificationService`, `MemoryVerificationDriver`                                                                             | KYC and KYB through the providers the market pack lists                                        |
| `./contracts` | `Verification`, `VerificationKind`, `VerificationStatus`, `StaffPinStore`, `Guardianship`, `SignInOptions`                    | the verification, PIN and guardianship ports; sign-in extras                                   |
| `./contracts` | `IdpSecondFactor`                                                                                                             | the second factors a login policy offers (`totp`, `u2f`, `otp_email`, `otp_sms`)               |
| `./contracts` | `AutomationPrincipals`, `AutomationPrincipalInput`                                                                            | mint and revoke the principal an automation runs as (ADR 0153 decision 2)                      |
| `.`           | `SignInMethod`, `signInMethodsOf`                                                                                             | the built-in sign-in methods a market offers (pack data), less the scope's switched-off ones   |
| `.`           | `AppApprovalService`, `MemoryAppApprovalChallengesDriver`                                                                     | sign-in and step-up by approving on the mobile app (number matching, QR)                       |
| `.`           | `AppApprovalRequested`, `AppApprovalApproved`, `AppApprovalDenied`                                                            | `sessions.app_approval.{requested,approved,denied}.v1`; notifications pushes on the first      |
| `./contracts` | `AppApprovalChallenges`, `AppApprovalChallenge`, `AppApprovalPurpose`, `AppApprovalStatus`                                    | the challenge store and the bound devices                                                      |
| `.`           | `LoginDirectoryWriterService`, `LoginDirectoryConfig`, `MemoryLoginDirectoryStoreDriver`                                      | this region's rows of the global login directory: `record` and `forget` identifiers (ADR 0451) |
| `./contracts` | `LoginDirectoryStore`, `loginDirectoryPrefix`, `LoginIdentifierKind`, `LoginIdentifier`, `LoginDirectoryKey`                  | the directory store port and the one key format, shared with the edge Worker                   |
| `./react`     | `useAppApprovalWait`                                                                                                          | the web's waiting screen: the number, the QR token, the poll                                   |
| `./native`    | `useAppApprovalSheet`                                                                                                         | the app's approve sheet: requester details, numbers, biometric check, approve, deny, scan      |
| `./contracts` | `Passkeys`, `PasskeyRefusal`, `PasskeyCreationOptions`, `PasskeyRequestOptions`, `PasskeyCredential`, `PasskeyResult`         | the device step of a passkey registration or sign-in, refusals as values                       |
| `.`           | `MemoryPasskeysDriver`                                                                                                        | passkeys in memory: tests, web, local runs                                                     |
| `./native`    | `ExpoPasskeysDriver`                                                                                                          | Expo: the iOS and Android credential manager through `react-native-passkey`                    |
| `.`           | `SocialProvider`                                                                                                              | the providers offered in every market once configured: `apple`                                 |
| `./contracts` | `AppleSignIn`, `AppleSignInRefusal`, `AppleCredential`, `AppleSignInResult`                                                   | the native Sign in with Apple device step, refusals as values                                  |
| `./native`    | `ExpoAppleSignInDriver`                                                                                                       | Expo on iOS: the Apple sheet through `expo-apple-authentication`, required on use              |
| `./native`    | `ExpoSignInBrowserDriver`                                                                                                     | Expo: the system authentication session and the app's link                                     |
| `./desktop`   | `ElectronSignInBrowserDriver`                                                                                                 | Electron main: the system browser and a loopback redirect                                      |
| `./react`     | `useSession`, `SessionValue`, `SignedInSession`                                                                               | the session in a component                                                                     |
| `./testing`   | `fakeSession`, `SessionFake`, `fakeIdentity`                                                                                  | a session in any status with spied actions; a resolver over named principals                   |
| `./testing`   | `runVerificationCase`, `VerificationCase`, `VerificationCaseResult`                                                           | the recorded-fixture harness every `Verification` driver (OS integrations) runs its cases on   |

## Configuring a member

```ts
// src/config/identity.config.ts of the console
import { Target } from "@stackra/contracts";
import { AuthFlow, IdentityConfig as BaseIdentityConfig } from "@stackra/identity";

export class IdentityConfig extends BaseIdentityConfig {
  override flow: Record<string, AuthFlow> = {
    [Target.Web]: AuthFlow.Bff,
    [Target.Pwa]: AuthFlow.Bff,
    [Target.Desktop]: AuthFlow.Pkce,
  };
  override idleMinutes = 30; // a forgotten shared till signs out
}
```

`IdentityConfig.sessionStore` (`memory` by default) and `IdentityConfig.approvalChallenges` (`memory` by default) pick the
`SessionStore` and `AppApprovalChallenges` drivers where gen gives none, so a service boots with no identity config; a
service's own session store is this field, while an app takes its flow's driver (`bff`, `pkce`) through gen. A product
that ships its own challenge driver selects it by name in `approvalChallenges` in production.

The flow per target picks the `SessionStore` driver gen wires for that target. A browser holds no client credential;
a device is a public client whose `issuer` and `clientId` are public values that runway's `config.identity` layer sets
per environment. No secret is ever in this configuration.

## The session

```tsx
const session = useSession();
if (session.status !== SessionStatus.SignedIn)
  return <Button onPress={() => session.signIn()}>Sign in</Button>;
return <Avatar name={session.user.displayName} src={session.user.avatarUrl} />;
```

- `useSession` starts the `SessionService` on mount; a server render stays `loading`. A failure to read the session
  leaves it signed out and goes to the bound `ErrorReporter`.
- Every state hands its memberships to `@stackra/tenancy`'s `TenantSwitcher`, so the switcher and the active scope
  follow the session.
- Every state sets the user's permission keys into `@stackra/iam`'s `PermissionSnapshotService` (empty when signed
  out), so `usePermission()` hides the same controls the session allows. Presentation only: the producer checks every
  call.
- `signIn` rejects `SignInCancelledError` when the user closes the hosted page; the page shows it inline.
- With `idleMinutes` set, a client without a pointer or key press for that long signs out. With `refreshOnFocus`, a
  window coming back into view reads the session again.
- `revoked` means the provider refused the device's session (revoked from "Sessions", or past its lifetime). The stores
  that hold offline data wipe on it and the client waits for a new sign-in (ADR 0338 decision 4).

## Revoke means wipe and lock

Bind `SessionOfflineSessionDriver` as `@stackra/query`'s `OfflineSession`. Its `isRevoked` signal turns on with
`SessionStatus.Revoked`, and `@stackra/query`'s `OfflineLock` then wipes the `outbox`, `cache` and `secrets` areas,
the device's queued calls, replicas, tokens and payload key, and locks. Its `isSignedIn` signal turning on again (a
fresh sign-in, since the wipe took the stored tokens) unlocks the device. When the tenant's offline limit (24 hours by
default) passes without a sync, the lock wipes the same way and calls the driver's `end`, which signs out on the
device even when the provider cannot be told.

An erasure revokes too: `./node`'s `EndErasedSubjectSessionsListener` handles @stackra/privacy's `SubjectErased` and
ends every provider session of the erased subject, so each of its devices turns `revoked` on its next refresh and wipes
what it keeps, the on-device search index among it; then it removes the subject's provider user, so it cannot sign in
again and the provider's copy of its name and email is gone. The user is found by the `stackra_user_id` metadata, so
provisioning must pass `IdpUserInput.stackraUserId` to `createUser`; a user created without it is not found, and the
listener logs `identity.erasure.no_provider_user` with the erasure id. It lives here because privacy does not depend on identity.

## The flows

The BFF (web, PWA): `GET <api><bffEndpoint>/session` answers `{ user } | null` with the cookie; sign-in leaves for
`<api><bffEndpoint>/login?returnTo=<path>`; sign-out posts to `/logout`. No token reaches JavaScript. Every BFF call
carries the CSRF header `csrfHeader` (default `x-stackra-csrf`), which @stackra/app's `CsrfGuard` requires on a
cookie-bearing POST; keep it equal to the API's `app.csrf.headerName`.

The server half is `./node`'s `BffService`; the host serves it from one raw endpoint (identity cannot import
@stackra/app, which depends on it):

```ts
export class AuthController extends Controller({ path: "/api/auth/*" }) {
  constructor(private readonly bff: BffService) {
    super();
  }
  handle(request: Request): Promise<Response> {
    return this.bff.handle(request);
  }
}
```

A raw endpoint that needs the caller reads the same cookie with `sessionOf` and passes the actor in the call's options,
as every caller of the action pipeline does (`CallOptions.actor`, ADR 0098):

```ts
export class ExportOrdersController extends Controller({ path: "/orders/export" }) {
  constructor(
    private readonly bff: BffService,
    private readonly pipeline: ActionPipeline,
  ) {
    super();
  }
  async handle(request: Request): Promise<Response> {
    const session = await this.bff.sessionOf(request); // undefined: no, forged or expired cookie
    if (session === undefined) return new Response(null, { status: 401 });
    const actor = { kind: ActorKind.User, id: session.user.userId, realm: Realm.Staff } as const;
    return Response.json(await this.pipeline.execute(ExportOrdersAction, {}, { actor }));
  }
}
```

| Route          | Does                                                                                                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET login`    | checks `returnTo` (an in-app path, or a URL on a `BffConfig.returnOrigins` origin; else 400), seals state, nonce and PKCE verifier in `<cookieName>_flow`, redirects to the provider                                                           |
| `GET callback` | checks the state, exchanges the code (client secret by HTTP Basic), checks the ID token's issuer, audience, expiry, nonce and `sid`, sets the session cookie, returns to `returnTo`; any failure returns with `sign_in_error=1` and no session (plus `sign_in_retry=1` for a provider outage or a failed handover) and is recorded with its `SignInFailureReason`: an `identity.sign_in.failed@1` audit entry, a warn log and the `identity.sign_in.failed{reason}` counter, through the `Logger`, `Metrics` and `AuditTrail` the optional `Container` binds (STA-3966) |
| `GET session`  | `{ user }`, or 401 (`sessionOf(request)` is the same read for a host)                                                                                                                                                                          |
| `POST logout`  | needs the CSRF header; `IdpAdmin.endSession(sid)` (a failure throws and keeps the cookie), clears the cookie, answers `{ redirectTo }`, the provider's end-session URL                                                                         |

Both cookies are `__Host-…; Path=/; HttpOnly; Secure; SameSite=Lax`, sealed with AES-GCM under a key HKDF-SHA-256
derives from `BffConfig.cookieKey` (the cookie name is the associated data). The session cookie holds the user and the
provider session id, never a token. `BffConfig` (key `bff`, server only, from `./node`): `redirectUri`,
`returnOrigins` (the first is exact and is where a path resolves), `postLogoutUri`, `cookieName` (default
`__Host-stackra_session`), `sessionMinutes` (480, at most 1440), `claimsMinutes` (60), `sessionCheckSeconds` (60),
`flowMinutes` (10), and the secrets `IDENTITY_BFF_CLIENT_SECRET`, `IDENTITY_BFF_COOKIE_KEY` (at least 32 characters;
let runway generate it) and `IDENTITY_BFF_COOKIE_KEY_PREVIOUS` (set only during a rotation).

A session is revocable (STA-3978). `sessionOf` refuses a cookie whose sealed claims (permissions, memberships,
assurance) are older than `claimsMinutes`, so the app signs in again (silently while the provider session lives) and
re-reads them. It also asks `IdpAdmin.sessionActive(sid)` whether the provider session still lives, trusting a yes for
`sessionCheckSeconds` per process: sign-out on another device, `identity.session.end_user` and an administrator all end
the provider session, so the cookie stops counting within that window. A provider that cannot answer throws (an
outage), never passes. To rotate the cookie key, move the current key to `IDENTITY_BFF_COOKIE_KEY_PREVIOUS`, set a fresh
`IDENTITY_BFF_COOKIE_KEY`, and clear the previous one after `sessionMinutes`: cookies sealed before keep opening until
they lapse, and every new one uses the fresh key. The issuer, client id and scopes are `IdentityConfig`'s. The ID token comes straight from the token
endpoint, so its signature is not checked (OpenID Connect Core 3.1.3.7).

PKCE (desktop, mobile): the issuer's discovery document gives the endpoints; sign-in sends an `S256` request through
the platform's `SignInBrowser`, checks the state, exchanges the code with the verifier, checks the ID token's issuer,
audience, expiry and nonce, and keeps the tokens and the user in the `secrets` storage area. The access token is renewed
a minute before it expires, with the refresh token rotated; `invalid_grant` drops the tokens (`revoked`), and any other
failure keeps the session so a signed-in device works through a provider outage (ADR 0206 decision 9). The flow needs
WebCrypto. No `SignInBrowser` driver ships here yet: the Expo and Electron ones come with their platform entries.

## Passkeys and password autofill

The hosted sign-in already offers passkeys and saved passwords: the system authentication session behind
`ExpoSignInBrowserDriver` is the browser, so iCloud Keychain, Google Password Manager and other credential providers
fill the provider's page with no app code. `Passkeys` is for an app that offers a passkey button of its own (ADR 0268
R3 still holds: a button, not a login form):

```ts
const passkeys = useContainer().get(Passkeys);
if (!passkeys.isSupported()) return; // hide the button
const result = await signInWithPasskey(passkeys, loginName, {
  challenge: (input) => client.identity.passkey.challenge(input), // POST /passkeys/challenge
  verify: (input) => client.identity.passkey.verify(input), // POST /passkeys/verify
});
if (!result.ok && result.error === PasskeyRefusal.NoCredential) await session.signIn(); // the hosted sign-in
```

The server half is `./node`'s actions, which the BFF serves over `IdpAdmin`:

| Action                                         | Actor     | Does                                                                                         |
| ---------------------------------------------- | --------- | -------------------------------------------------------------------------------------------- |
| `ChallengePasskeyAction` (`passkey.challenge`) | anonymous | a ZITADEL v2 session with the login's user check and a `webAuthN` challenge; its `publicKey` |
| `VerifyPasskeyAction` (`passkey.verify`)       | anonymous | the session's `checks.webAuthN`; answers the verified session the BFF turns into its own     |
| `RegisterPasskeyAction` (`passkey.register`)   | user      | `POST /v2/users/{id}/passkeys` for the caller's own provider user; its `publicKey`           |
| `ConfirmPasskeyAction` (`passkey.confirm`)     | user      | `POST /v2/users/{id}/passkeys/{passkeyId}` with the credential and a name                    |

The sign-in pair runs in the public API area with its own bucket (10 a minute); a refused credential or an unknown
login is `UnauthenticatedError`. `registerPasskey(passkeys, name, { register, confirm })` is the client half of
registration. The caller's provider user is found by its `usr_` id, which `IdpAdmin.createUser` keeps as the
`stackra_user_id` metadata (`stackraUserId`). The relying party is the provider's domain (the host of
`IdpAdminConfig.url`), so the app must list it: `webcredentials:<issuer host>` in the iOS associated domains, and the
provider's domain must serve `/.well-known/apple-app-site-association` (`webcredentials.apps`) and
`/.well-known/assetlinks.json` (`delegate_permission/common.get_login_creds`) for the app's team id, bundle id and
signing certificate. Without them every call refuses `unsupported`. `ExpoPasskeysDriver` needs
`react-native-passkey` in the app's own dependencies (native code, autolinked at prebuild); the web and tests use
`MemoryPasskeysDriver`.

## Step-up, external providers, PINs, keys, guardians and verification

- **Step-up.** (`AssuranceLevel` is `@stackra/contracts`'.) `requireAssurance(assuranceOf(claims, identity), AssuranceLevel.Aal2, identity, now)` refuses
  `step_up_required` when the level is lower or the authentication is older than `stepUpMaxAgeMinutes`; the client then
  calls `session.signIn(stepUpSignIn())`. Which actions need it is rule and settings data.
- **App approval** (GitHub Mobile style). `AppApprovalService.request({ purpose, requester, loginHint })` answers a
  ticket: the number the web shows, the QR token it draws, and a poll secret. The signed-in app lists
  `pending(approver)` (the requester's device, IP, coarse location and user agent, and the number plus
  `appApprovalDecoys` decoys), runs its biometric check and calls `approve(id, approver, number)`; a wrong number
  denies. Scanning the QR code calls `redeem(qrToken, approver)` and approves with no number. The web polls
  `status(id, pollSecret)` (`pending`, `approved` or `ended`, never more) and calls `complete` once for the
  `AppApprovalGrant` its BFF turns into a session, or, with `purpose: "step_up"` and the `sessionId`, into a fresher
  authentication for `stepUpMaxAgeMinutes`. An unknown account gets a ticket that looks the same and lapses. Only a
  device bound through `AppApprovalChallenges.bindDevice` answers (`appApprovalEnrolledDevicesOnly`); one pending
  challenge per principal per requesting device; `appApprovalMaxRequests` per `appApprovalWindowMinutes` per device
  and per target. Time to live, digits, decoys and the assurance reached are `IdentityConfig` values; `app_approval`
  is offered where the pack lists it under `signInMethodsKey`.
- **External providers.** A market pack lists its sign-in providers under `signInProvidersKey`; `externalProviders`
  maps each to its id at this deployment. `session.signIn(externalSignIn(key, identity))` sends the hosted sign-in
  straight there.
- **Sign in with Apple** (STA-1578, App Store guideline 4.8). Set `externalProviders.apple` to the id of ZITADEL's
  Apple provider (`@stackra/infra-identity`'s `appleIdp` output); `signInProvidersOf` then offers `apple` in every
  market, after the pack's providers, and `externalSignIn(SocialProvider.Apple, identity)` sends the hosted sign-in
  (web, desktop, and the phone's system authentication session) to Apple through ZITADEL. A phone app that wants
  Apple's native sheet uses the `AppleSignIn` port: `ExpoAppleSignInDriver` needs `expo-apple-authentication` in the
  app (an optional peer, `catalog:mobile`; without it every call throws an error naming it), the app renders that
  library's `AppleAuthenticationButton`, and the server checks the token and exchanges it (not built here). The
  checks, in order: the server makes a random nonce per attempt and keeps it with the attempt; the app passes it to
  `AppleSignIn.signIn`, which hands Apple its SHA-256; the server verifies the identity token's signature against
  Apple's published keys (`https://appleid.apple.com/auth/keys`), `iss` `https://appleid.apple.com`, `aud` the app's
  bundle id, `exp`, and that `nonce` is the SHA-256 of the nonce it kept (then forgets the nonce, so a token is used
  once). The browser route (`externalSignIn(SocialProvider.Apple, …)`) and the native OAuth handoff
  (`NativeBffService`, STA-3684) need none of this: the identity provider runs Apple's code flow itself.
  An iOS app that offers any social provider must offer Apple too; runway's `mobile.<app>.signIn.social` refuses one
  that does not and adds the `com.apple.developer.applesignin` entitlement. The labels are
  `identity::enums.social_provider.apple` and `identity::ui.sign_in.continue_with_apple`.
- **Staff PINs.** `StaffPinService.enrol`, `switchTo` and `override` keep a salted PBKDF2 hash per device and staff
  member (in the `secrets` area on the till), lock out after `pinMaxAttempts`, and check the manager's permission
  through the IAM decision point.
- **API keys.** `mintApiKey(ApiKeyKind.Publishable, identity)` makes a prefixed, checksummed key; the gateway calls
  `checkPublishableKey(key, origin, record.origins, identity)` before the lookup. The identity service stores
  `hashApiKey(key)` only; the gateway calls `ApiKeyVerifierService.verify(key, origin)`, which refuses a malformed key
  without a lookup, then reads the record by hash through `ApiKeyStore` and checks revocation, expiry and the origin.
  A passing key's use is written through `ApiKeyStore.recordUse(id, at)` (the record's `lastUsedAt`, for key hygiene)
  when the last one is older than `apiKeyLastUsedSeconds` (60; `0` writes every time). A failed write never refuses
  the key. A store without the column keeps the port's no-op default.
- **IdP admin.** `IdpAdmin` creates users and machine users, lists and ends sessions, runs the device flow and sets login
  policies. `ZitadelIdpAdminDriver` reads `IdpAdminConfig` (key `idp_admin`): the URL of the managed or the tenant's own
  ZITADEL, and the `IDENTITY_IDP_ADMIN_TOKEN` secret. `listAuthMethods(userId)` answers a user's enrolled methods as
  RFC 8176 `amr` codes, so `assuranceOf({ amr: methods }, identity).level` is the level they reach: the security
  page's MFA enrolment list compares it with the MFA rule's level. A `LoginPolicy` may list `externalProviderIds`
  (the market pack's sign-in providers through `IdentityConfig.externalProviders`) and `secondFactors`
  (`IdpSecondFactor`); the organisation then offers exactly those, and a list left out is not touched.
- **Automation principals.** `AutomationPrincipals.mint({ automationId, scopeId, name })` gives an automation its own
  `service` principal (ADR 0153 decision 2), the same one on every publish until `revoke(principalId)`. The identity
  service implements it over its principals table; `MemoryAutomationPrincipalsDriver` serves tests. Its grants are
  the publisher's choice, checked by `@stackra/workflow`'s `PublisherAccess`.
- **Guardians.** `GuardianActingService.actFor(actor, minor, { purpose, birthDate, ageOfMajority })` checks the link,
  its restrictions and the pack's age, and returns the delegated principal to record.
- **Verification.** `VerificationService.register(key, driver)` wires providers; `verify(request, resolved, on)` tries
  the providers the pack lists under `verificationPackKey` for the request's kind, in order.
  `verifyThrough(request, candidates)` runs it through the Connections `ProviderResolver#candidates("verification", …)`
  of `@stackra/integrations` answers instead. `request.use` says whose check it is: `platform` (the default; Figentra's
  own KYB and KYC of a tenant) is pinned to platform Connections (`{ pin: "managed" }`) and an `own` candidate is
  skipped again here; `tenant` (a tenant checking its customers) takes the tenant's own Connection first, then the
  managed one. The result carries the `mode` that answered. Vendor Connections live in the OS integrations service.
- **Verification drivers.** The vendor drivers (Wathq, ZATCA lookup, Nafath, UAE Pass, Didit, Uqudo or Sumsub,
  ComplyAdvantage; Middesk and Persona for the US pack) are OS integrations code (ADR 0443 decision 7, os-104); this
  package keeps the port, `VerificationService`, `MemoryVerificationDriver` and the harness below. Each vendor driver
  ships recorded cases from the vendor's public documentation, marked `certification: "pending"` until a run against
  the vendor's sandbox passes (owner decision D3, 2026-10-27).

## Sessions: where you are signed in, sign out everywhere

`./node`'s session calls (STA-1580) act on the identity provider's sessions through `IdpAdmin`, permissions in
`SessionPermissions` (ADR 0462). The screens belong to the template lines (STA-284); core ships no UI and no lang keys.

| Call                                               | Who                         | What                                                                     |
| -------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------ |
| `ListMySessionsQuery` (`session.list@1`, L1)       | the signed-in user          | the caller's live sessions: id, `createdAt`, `lastActiveAt`, `userAgent` |
| `EndMySessionAction` (`session.end@1`, L2)         | the signed-in user          | ends one of the caller's own sessions; another's is `NotFoundError`      |
| `EndAllMySessionsAction` (`session.end_all@1`, L2) | the signed-in user          | ends every session of the caller, this device's too; answers `{ ended }` |
| `EndUserSessionsAction` (`session.end_user@1`, L3) | an administrator or service | ends every session of the `usr_` subject; audited with the count         |

The caller's provider user is found by the actor's `usr_` id, never a body field; a call on someone else's behalf is
refused. Each device sees `SessionStatus.Revoked` on its next refresh. The provider's sessions span every scope a person
belongs to and identity holds no membership, so grant `identity.session.end_user` to platform or support roles only.

## Login policy: MFA enforcement (STA-2817)

A tenant administrator decides how the tenant's people sign in: force a second factor for everyone, choose the allowed
methods, the second factors and the external providers offered, and what the login page reveals (ADR 0207 decision 1,
ADR 0410 decision 4). Core ships no screen; a template's security settings call these two.

| Call                                                     | Who                         | What                                                                                      |
| -------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| `ShowLoginPolicyQuery` (`login_policy.read@1`, L1)       | an administrator or service | the policy in force: the organisation's own, or the instance default it inherits          |
| `SetLoginPolicyAction` (`login_policy.set@1`, L3, `aal2`) | an administrator or service | pushes the policy to the organisation; audited before and after; answers the policy now   |

- The organisation is the session's: the call's scope, mapped by the host's `IdpOrganizations` binding (the identity
  service keeps which organisation it made for which tenant). Nothing in the request names an organisation, tenant or
  scope. A platform call, a scope with no organisation, or a host that binds only the memory driver answers
  `NotFoundError`, so nothing is changed by mistake.
- `organizationOf(scope)` answers only for the exact node the organisation belongs to (the tenant's root), as an
  `IdpOrganization` naming that node; a descendant (a branch) answers `undefined`. Both calls also refuse with
  `NotFoundError` unless the answered node is the call's own scope, so a host lookup that walks up the path never lets
  a grant held at a branch change how the whole tenant signs in (ADR 0294, ADR 0462).
- A list the request leaves out (`externalProviderIds`, `secondFactors`) keeps what the organisation offers now.
- Before any provider write, `loginPolicyRejectionOf` refuses a policy that would lock everyone out or names a provider
  outside `IdentityConfig.externalProviders`, as `LoginPolicyRejectedError` (`login_policy_rejected`) with a
  `LoginPolicyRejection` reason: `no_sign_in_method`, `no_second_factor` or `unknown_provider`. The labels are in
  `assets/lang/<locale>/identity.json` under `enums.login_policy_rejection`.
- Setting is L3 with a fresh `aal2` step-up; grant `identity.login_policy.set` at the tenant's root to its owner and
  administrator roles. The audit (the policy before and the one attempted) is recorded before the provider writes, so a
  call refused part way still shows what it tried; it carries the rules and provider-side ids only, never a person.
- A forced second factor covers everyone, including users who sign in through an external provider: the ZITADEL
  driver writes `forceMfaLocalOnly: false` with it, and reads a policy forced on local sign-ins only as not forced.
- `ZitadelIdpAdminDriver` writes the rules, providers and second factors as separate calls in a sign-in-safe order:
  additions first, then a forced second factor or a method turned off, removals last. A write that fails part way
  (`IdpAdminUnavailableError`, retryable) leaves a looser policy, never a lock-out.
- Neither call is an MCP tool: how a whole tenant signs in is an administrator's decision.
- The staff organisation's policy stays in infrastructure code (`@stackra/infra-identity`), not behind these calls.

## Account deletion (App Store 5.1.1(v), Play)

App Store Review Guideline 5.1.1(v) and Google Play's account deletion policy ask that an app which lets people create
an account lets them delete it from inside the app. This package ships the server side and the client hooks; the screen
belongs to the template line (os/mobile, os/console), never to core's reference app.

1. **Ask.** `DeleteMyAccountAction` (`identity.account_deletion.request@1`, `POST /account-deletion`) schedules the
   caller's own account (the actor's `usr_` id, never a body field; a call on someone else's behalf is refused). It
   needs a fresh step-up (`stepUp: aal2`): an old sign-in gets `step_up_required`, the screen signs in with `stepUpSignIn()` and
   asks again. It answers `{ requestedAt, dueAt }`, `dueAt` being `IdentityConfig.accountDeletionGraceDays` later (30
   by default, 0 to 90), and records `identity.account_deletion.scheduled.v1`. Asking again answers the same date.
2. **Change of mind.** `CancelAccountDeletionAction` (`.cancel@1`, `DELETE /account-deletion`) removes it and records
   `identity.account_deletion.cancelled.v1`; `ShowAccountDeletionQuery` (`.read@1`) answers the date for the screen.
3. **Erasure.** The hourly system job `EraseDueAccountsAction` (`.erase@1`) runs once per scope and takes that scope's
   due ones. A subject a live legal hold names (`@stackra/privacy/contracts`' `SubjectHolds`) is pushed back a day and
   logged by erasure id, so held ones never take the batch; any other is handed
   to privacy's `EraseSubjectAction` (the erasure saga, which keeps held rows too) and records
   `identity.account_deletion.started.v1`. The saga's `SubjectErased` reaches `EndErasedSubjectSessionsListener`,
   which ends every provider session and then removes the provider user: personal data first, the login last.

A host binds `AccountDeletions` to `PostgresAccountDeletionsDriver` (`./node`, migration `identity.0001`,
`identity.account_deletions`; `MemoryAccountDeletionsDriver` in tests and previews) and `SubjectHolds` to privacy's
`PostgresSubjectHoldsDriver`, and serves the three user calls through its BFF. Both stores, the hold check and the
erasure act in the session's tenant partition (null or `-` outside one) under forced row-level security; nothing reads
across tenants. A deletion is found in the tenant whose session asked for it.

**Wiring the screen in a template line.** The settings screen calls the generated client through the hook and takes
its words from the `identity.ui.account_deletion` lang keys (`assets/lang/<locale>/identity.json`, seven locales):

```tsx
// os/mobile: app/(settings)/account.tsx
import { stepUpSignIn, StepUpRequiredError } from "@stackra/identity";
import { useSession } from "@stackra/identity/react";
import { useAccountDeletionSheet } from "@stackra/identity/native";
import { authenticateAsync } from "expo-local-authentication";

const deletion = useAccountDeletionSheet({
  load: () => api.identity.accountDeletion.read({}),
  request: () => api.identity.accountDeletion.request({}),
  cancel: () => api.identity.accountDeletion.cancel({}),
  verify: () =>
    authenticateAsync({ promptMessage: t("identity.ui.account_deletion.verify_prompt") }).then(
      (r) => r.success,
    ),
});
const session = useSession();
if (deletion.error instanceof StepUpRequiredError) await session.signIn(stepUpSignIn()); // then deletion.request() again
return deletion.dueAt ? (
  <Notice
    text={t("identity.ui.account_deletion.scheduled", { date: formatDate(deletion.dueAt) })}
    action={deletion.cancel}
  />
) : (
  <DangerButton onPress={deletion.request}>
    {t("identity.ui.account_deletion.confirm")}
  </DangerButton>
);
```

The console (os/console) does the same with `useAccountDeletion` from `./react`, with no device check. Put the entry
where App Review finds it (Settings, Account), not behind support, and keep the screen reachable while a deletion is
scheduled so it can be cancelled.

## Production stores

Every identity store ships a `memory` driver for dev and tests. A deployed environment keeps its data in Postgres
(ADR 0541). `IdentityStoresConfig` (`identity.identity_stores`) picks the driver per port:

| Field                  | Port                   | `postgres` table                 | Other drivers                     |
| ---------------------- | ---------------------- | -------------------------------- | --------------------------------- |
| `apiKeys`              | `ApiKeyStore`          | `identity.api_keys`              | `service` (reads identity by hash) |
| `servicePrincipals`    | `ServicePrincipals`    | `identity.service_principals`    | `config` (the default, STA-3565)  |
| `automationPrincipals` | `AutomationPrincipals` | `identity.automation_principals` |                                   |

When `STACKRA_ENVIRONMENT` is `preview`, `staging` or `production`, a `memory` field fails boot with a message that
names the field. `servicePrincipals` defaults to `config`, the callers runway renders (see "Service principals" below),
so only a service that keeps its principals in the table sets it to `postgres`. Set the drivers in runway:

```yaml
config:
  identity.identity_stores:
    apiKeys: postgres # or service, in a service that only answers API-key calls
    automationPrincipals: postgres
    # servicePrincipals: postgres, only when the service keeps its principals in the table
```

Each table carries a nullable `tenant_id` under the forced policy: a tenant session reads and writes only its own
rows, and a session with no tenant only the platform's (NULL) rows. An API key rests as the SHA-256 of its text only
(`hashApiKey`); `PostgresApiKeyStoreDriver.add` refuses anything else, and so does the table's check constraint. The
gateway finds a key by its hash, and an inbound service token its principal by subject, before the call has a tenant:
each goes through a `SECURITY DEFINER` system function that returns the id and the tenant id only, and the driver then
reads the row inside that tenant (ADR 0239 gap A). The migrating role must hold `CREATEROLE` for those functions.

`SessionStore` and `Passkeys` are not in this config. They are a client's sign-in flow and a device's credential
manager; the identity provider keeps the sessions and the passkeys, so there is no server table to keep.

## Operator bootstrap (STA-1586)

An environment's operator roster starts empty, and nobody can grant the first operator through the UI.
`BootstrapOperatorAction` (`identity.operator.bootstrap@1`, `POST /platform/operators/bootstrap`, platform area) gives
the user with an email a role at the platform node, the root of the scope tree: `SystemRole.Owner` unless `role`
names another. It finds the provider's one human user with the email and its `stackra_user_id`
(`IdpAdmin.findStackraUserId`; two users with the email is an error, never a guess), reads the roles the user holds
there (`RolesAtNode`) and writes the grant through `@stackra/iam/contracts`' `RoleGrants`, which the IAM service binds.
It answers `OperatorBootstrapOutcome`: `granted`, `already_granted` (nothing written), `would_grant` (`dryRun`,
nothing written) or `not_found`. The pipeline audits every call; the action adds the user id, role and outcome, never
the email.

`OperatorPermissions.bootstrap` is L4 and system-held: only a service principal acting for no one passes the decision
point, so no user, operator or agent can call it. The caller is the environment's bootstrap credential: a ZITADEL
service account of that environment whose token the gateway verifies into a `service` actor. The owner runs it with
`stackra ops bootstrap-operator --env <env> --email <email>` (the CLI README and the deploys runbook say where the
token comes from).

## Store review sign-in (STA-3694)

App Review and Google Play review cannot receive a mailed code or pass a bot check, so an app whose only sign-in is an
emailed code is rejected without a review path. `StoreReviewSignInService` gives one configured review address a fixed
code instead. **It is for store review only**: never give the address or the code to anyone else.

- **Off by default.** `StoreReviewSignInConfig` (key `identity.store_review_sign_in`) ships with no `address`; the
  feature is off and every check is refused.
- **The code is a secret.** It comes from the `IDENTITY_STORE_REVIEW_CODE` secret only, never from config or code. With
  the address set but the secret missing or not `codeLength` digits (default 6), the review address is refused and
  `identity_store_review_sign_in_code_not_ready` is logged at error level: the path fails closed and never falls back
  to a mailed code.
- **Host wiring.** In the send handler, `isReviewAddress(email)` true means skip the bot check and send no mail. In the
  verify handler, a review address goes to `verify(email, code)` (never to the normal code check); when it resolves,
  sign the review account in through the ordinary path, so the session has a member's limits and no extra permission.
- **One refusal.** A wrong code, another address, the feature off and a missing or malformed code all throw the same
  `StoreReviewSignInRefusedError` (`store_review_sign_in_refused`, 401) with no detail.
- **Limited and audited.** The review address's checks are limited to `checksPerMinute` (default 5) and `checksPerDay`
  (default 30) across every network address together, since its code never changes (`RateLimitedError` past either):
  the daily cap keeps a guesser to a few dozen tries a day, where the minute limit alone would allow 7,200. Every check writes one audit
  entry (`identity.store_review_sign_in.check@1`, `ok` or `refused` with the reason code); neither the address nor a
  code is ever in an audit entry, a log line, an error or a counter key. The code is compared in constant time.

**Set it up (owner).** Choose an address you control and use for nothing else, and six random digits. Put the digits
in the vault as `IDENTITY_STORE_REVIEW_CODE` for the production environment, set the address in runway
(`config.identity.store_review_sign_in.address`) or the dashboard's config layer, deploy, and type both into App Store
Connect (App Review Information, sign-in required) and Play Console (App content, App access) with the note "Enter the
email, tap Send code, then type the code given here. No email is sent to this address." Seed a demo organisation for
the review account so the reviewer sees real content.

**Rotate the code.** Put new digits in the vault, wait for the secret to reach the environment, then update both store
consoles. **Turn it off.** Empty the address and deploy; delete the secret afterwards.

## Emailed sign-in code send limits (STA-3683)

Sending an email code is a public action that costs money and can be used to spam a person or to find out which
addresses have accounts. `CodeSendLimitsService` holds the default server limits, so no app invents its own. The host's
send handler calls `check` after its bot check (Turnstile on the web, device attestation on native) and before it looks
the address up or sends anything:

```ts
await limits.check({ address: body.email, network: request.headers.get("cf-connecting-ip"), tier });
```

| Limit (setting in `CodeSendLimitsConfig`, key `identity.code_send_limits`)       | Default         |
| -------------------------------------------------------------------------------- | --------------- |
| Per address, per 10 minutes, web (`webPerAddress`)                               | 3               |
| Per address, per 10 minutes, native (`nativePerAddress`)                         | 2               |
| Per address, per 10 minutes, unattested native while enforced (`nativeUnattestedPerAddress`) | 1  |
| Per address, per day, any client (`perAddressPerDay`)                            | 10              |
| Per network address, per 10 minutes, web / native / unattested native            | 20 / 10 / 5     |
| Global brake, every address (`globalPerMinute`)                                  | 120 a minute    |
| `Retry-After` of every refusal (`retryAfterSeconds`)                             | 600 seconds     |

- **One refusal.** Every limit refuses with the same `RateLimitedError` (`rate_limited`, HTTP 429) and the same
  `Retry-After`, with no `RateLimit-Limit` or `RateLimit-Remaining`, so the answer never tells which limit was hit or
  whether an account exists. The service never looks accounts up, so a known and an unknown address take the same path.
- **The brake alerts.** When the global brake trips, every send is refused and `identity_code_send_brake` is logged at
  error level at most once a minute; point the operations alert at that event. Each refusal logs
  `identity_code_send_limited` at warn level with the reason; neither line holds the address or the network address.
- **The tier is proven, not claimed.** `CodeSendTier.Web` is a browser whose bot check passed. A native app is
  `native`; with device attestation enforced, a native request with no verified proof is `native_unattested` and gets
  the strict limits. It counts on the native counters, so proving the device later adds no quota.
- **A refusal spends nothing wider.** The limits are taken in turn (per network, per address, per day, then the
  brake) and the first refusal stops there, so one caller hammering the endpoint cannot trip the brake for every
  member, and sends an address's short window refused do not spend its daily quota.
- **An IPv6 caller counts by its `/64`.** One home or cloud machine holds a whole `/64` and could send each request from
  a new address in it, so the per-network limit counts the prefix; an IPv4-mapped address counts as its IPv4 address.
- **Store.** Each limit is a token bucket in `@stackra/actions`' `RateLimitStore` (the window form of STA-3604's
  `rateLimit`: it holds the limit and refills it over the window). Bind the Valkey or Postgres driver when the API runs
  on more than one instance. If the store fails, the send goes ahead and `identity_code_send_limits_unavailable` is
  logged: the identity provider's own limit still holds, and a limit outage must not lock every member out.
- **Change a number** in the dashboard's config layer (runway `config.identity.code_send_limits`) or by overriding the
  class; every number is a whole number from 1, so a limit can be loosened but never switched off.

## Native sign-in with Google, GitHub and other providers (STA-3684)

An Expo app signs in with any provider the identity provider offers through the web OAuth clients it already has, with
no new client, and the session never travels in a URL:

1. The app calls `signInWithProviderNatively({ bff, callbackUrl, scope })` (`./native`). It makes a PKCE verifier and
   opens `<bff>/login?client=native&challenge=<S256>` in an auth session (`openAuthSessionAsync`).
2. The host serves `NativeBffService` (`./node`) instead of `BffService`. The provider's callback is unchanged; for a
   native attempt the service mints a one-time code (only its SHA-256 is kept, bound to the challenge, 60 seconds,
   `BffConfig.nativeCodeSeconds`) in `NativeSignInCodes` and redirects only to `BffConfig.nativeCallbackUrl`.
3. The app posts `{ code, verifier }` to `<bff>/exchange` and gets the session cookie and the user. A replayed code, a
   wrong verifier and an expired code are the one `native_sign_in_refused` (400) and end the session at the provider.

**Verified links, never a custom scheme.** `nativeCallbackUrl` must be an `https` link on a host the app's runway entry
lists under `mobile.<app>.identity.links`: Runway then writes `applinks:<host>` into the app and serves
`apple-app-site-association` and `assetlinks.json` for that host from the declared bundle id, Apple team and package
id (`platformRows`), so no other app can register the redirect and catch the code. The schema refuses a custom scheme.
Add the provider's redirect to the web OAuth client at the identity provider as for the web (nothing native-specific),
bind a shared `NativeSignInCodes` driver when the API runs on more than one instance (the memory driver is per
process), and limit `login` and `exchange` at the edge (Tanel runs 20 starts and 10 exchanges a minute per network
address).

## Operator and staff console sign-in (STA-3699)

An operator or staff console is not a customer app: its sign-in is the emailed code only. Serve `ConsoleBffService`
(`./node`) as the console's BFF. It refuses a start that selects an external provider (an
`IdentityConfig.externalProviderScope` scope or `idp_hint`) or a native handoff, and a callback whose ID token's `amr`
has none of `CONSOLE_SIGN_IN_METHODS` (`otp`, the emailed code) gets no session, so a Google or GitHub sign-in is refused
on the server even if the provider's page showed one. Nothing about it is a setting: the console host chooses the class
in code, so no stray configuration value can turn a provider on. Also:

- give the console's organisation a login policy with `allowExternalIdp: false` and `externalProviderIds: []`
  (`SetLoginPolicyAction`), so the provider's page shows no provider;
- put Cloudflare Access in front of the console's host, so only the staff's identity reaches the sign-in at all;
- the email-code send limits (STA-3683) apply as everywhere.
## Native device attestation (STA-3682)

A native app cannot draw the Turnstile widget without a web view, and a web view bot check is fragile. Native apps
prove the device instead: Apple App Attest on iOS, Google Play Integrity on Android, each bound to a single-use server
challenge and to the request's subject (the address a code goes to).

- **Server.** `DeviceAttestationService` issues challenges (`challenge`, five minutes, only the hash is kept in
  `DeviceChallenges`), registers an iOS key once (`registerAppAttestKey`), and turns a request's `x-device-proof`
  header (`DEVICE_PROOF_HEADER`) into a `DeviceProofJudgement`: `verified`, `absent`, `invalid` or `unverifiable`, and
  whether the strict limits apply. It never throws and logs `identity_device_proof_checked` with the platform, the
  outcome and the mode only.
- **Ports.** `AppAttestVerifier` (the attestation chain to Apple's App Attest root, the App ID, the nonce, then each
  assertion's signature and counter) and `PlayIntegrityVerifier` (the token's request hash, package, app and device
  verdicts and age). `AppleAppAttestVerifierDriver` is the App Attest one: set `AppleAppAttestConfig.appId`
  (`<team id>.<bundle id>`, key `identity.app_attest`) and bind an `AppAttestKeys` store (memory here; a shared one on
  several instances). `GooglePlayIntegrityVerifierDriver` is the Play Integrity one: set
  `GooglePlayIntegrityConfig.packageName` (key `identity.play_integrity`) and the `IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT`
  secret (the service account's JSON key). It asks Play to decode each standard token (Google alone can, for standard
  requests) and passes it only for this request hash and package, an app Play recognises (`requirePlayRecognized`), a
  device meeting device integrity and a verdict at most `maxAgeSeconds` old. Without the package or the key, or while
  Google does not answer, every Android proof is `unverifiable`, so a deploy still works in monitor mode.
- **App.** `proveDevice({ integrity, server, subject })` (`./native`) makes the header from `@expo/app-integrity`'s calls
  and a key store the app passes in, so this package takes no dependency on it. It answers `null` on a simulator,
  without a Cloud project, on failure and after 6 seconds; the request then goes without a proof.
- **Monitor, then enforce.** `DeviceAttestationConfig.mode` (key `identity.device_attestation`) is `monitor` by
  default: every outcome is recorded and nothing changes. Watch the outcome counts, then set `enforce`: a native request
  without a verified proof is `strict` (give it `CodeSendTier.NativeUnattested` for the email-code limits) and
  `assertVerified` refuses it with the one `DeviceAttestationRefusedError` where the host hard-blocks. `off` checks
  nothing.
- **Store setup (owner).** iOS: the App Attest capability on the App ID (the entitlement's `production` environment
  for store and TestFlight builds), and the team id and bundle id in the app's runway identity. Android: link the app to
  a Google Cloud project in Play Console (App integrity), enable the Play Integrity API there, and create a service
  account whose key the Play Integrity driver reads from the secret store; the Cloud project number goes to the app
  with each challenge.
- **No web view bot check in native apps.** The native default is attestation. An app that still draws Turnstile in a
  React Native web view must allow `about:srcdoc` in `originWhitelist` (react-native-webview checks every frame against
  it before `onShouldStartLoadWithRequest`), allow non-top frames and give the wrapper a minimum height, or the
  challenge never completes (Turnstile error 300031).

## The sign-up gate: waitlist and invitations (STA-3546)

Who may create an account is a setting, not code: `identity.signup.mode` (`IdentitySettings`, section `signup`) is
`open` (anyone, the default), `waitlist` (people join a list and sign up once an admin admits them) or `invite_only`
(only people an admin invites). An admin changes it in the dashboard; the platform's value governs the product's own
sign-up, and a tenant's value governs sign-up into that tenant. The mode is sent to clients, so a sign-up screen can
show the waitlist form instead, and the platform can lock it for every tenant.

- `JoinWaitlistAction` (`identity.waitlist_entry.join@1`) is anonymous and public, 5 calls a minute. It works only in
  `waitlist` mode (`WaitlistClosedError` otherwise) and answers the same receipt whether the email is new, waiting or
  admitted, so it never tells who is on the list.
- `AdmitWaitlistEntryAction` (`.admit@1`) lets a waiting entry in; `InviteToSignupAction` (`.invite@1`) lets an email
  in without waiting (and is how people get in under `invite_only`). Both are L3, so the panel confirms them, and both
  record `identity.waitlist_entry.admitted.v1` (ids only) for a notifications listener to send the message.
- `WaitlistEntryResource` is the admin page: the list with a status filter, the View page, Admit on rows and in bulk,
  and the Invite form. The host places it in its own navigation.
- `SignupGateService.check(email, { invited })` is the gate. The host calls it on its account-creation path (its BFF's
  sign-up handler, or the provider's pre-creation callback) before the provider user is made. It refuses with one
  `SignupClosedError` (only the mode, never whether the email is listed). Pass `invited: true` when the host holds its
  own valid invitation for the email, such as a tenant membership invitation.

Entries live in `identity.waitlist_entries` (migration `identity.0002`), one per owner and email (stored trimmed and
lower-cased), each owner's rows behind row-level security. The email is personal data: only admins see it, and it is
never logged, returned to the joiner or put in an event.

## The login directory (ADR 0451)

Sign-in finds a person's region through a global directory that holds keyed hashes only (ADR 0353 decision 4).
`loginDirectoryPrefix` is the one key format: the identifier normalised (email lower-cased, phone E.164), HMAC-SHA-256
under the directory key, `dir:<key id>:<kind>:<hex>:`. A region writes `<prefix><region>`; the edge Worker
(`@stackra/infra-cloudflare`'s `loginDirectoryHandler`) lists the prefix.

The host's listeners on its own identity events call `LoginDirectoryWriterService`: `record` on an account created or
an identifier verified, `forget` of the old and `record` of the new on a change, `forget` of all on delete. Configure
`LoginDirectoryConfig` per region (`region`, `keyId`; the key is the `IDENTITY_LOGIN_DIRECTORY_KEY` secret) and bind a
`LoginDirectoryStore` driver that sends `loginDirectoryKvRequest` calls. Tenant handles are tenancy's, not here.

## Auth events in the audit chain (STA-1579)

Sign-in, failed sign-in, second-factor, lockout and sign-out happen inside ZITADEL. `ZitadelAuthEventsService` is the
receiving end of a ZITADEL Actions v2 **event** target: it verifies the `ZITADEL-Signature` header (HMAC-SHA256 of
`<t>.<raw body>`, five minutes' tolerance, Web Crypto) with `IdpAdminConfig.eventsSigningKey` (the
`IDENTITY_IDP_EVENTS_SIGNING_KEY` secret) before parsing, maps the event type to an `IdpAuthEvent`, and writes one
`AuditEntry` through `@stackra/actions`' `AuditTrail` port, so `@stackra/access-log`'s `postgres` driver chains it in
the scope's write audit. The key is `identity.idp_auth_event.<event>@1`; failures and lockouts are `refused` with the
event as the code; the actor is the webhook source `whk_zitadel`, and `fields` hold the provider's user, organisation,
event type and sequence (ids only; the event payload, with IP and user agent, is never stored). Other event types are
acknowledged and ignored. The host passes the organisation-to-scope mapping, and serves it from a raw endpoint:

```ts
export class IdpEventsController extends Controller({ path: "/webhooks/zitadel/auth-events" }) {
  constructor(
    private readonly events: ZitadelAuthEventsService,
    private readonly orgs: OrgScopes,
  ) {
    super();
  }
  handle(request: Request): Promise<Response> {
    return this.events.handle(request, (org) => this.orgs.scopeOf(org));
  }
}
```

**Owner step:** the ZITADEL target and execution are not in `@stackra/infra-identity`'s Pulumi slice, because the
pinned provider (`@pulumiverse/zitadel` 0.2.0) has no Actions v2 `Target`/`Execution` resource. Create them once per
instance through the ZITADEL console or the v2 Actions API: a `restWebhook` target to the endpoint above (copy its
signing key into the `IDENTITY_IDP_EVENTS_SIGNING_KEY` secret), and an event execution on the event types listed in
`ZITADEL_AUTH_EVENTS` (`user.human.password.check.succeeded`/`failed`, `user.human.passwordless.token.check.*`,
`user.human.externallogin.check.succeeded`, `user.human.mfa.otp.check.*`, `user.human.u2f.token.check.*`,
`user.human.otp.sms.check.*`, `user.human.otp.email.check.*`, `user.locked`, `user.human.signed.out`,
`session.terminated`).

## The claims

A Stackra token carries, besides `email`, `name` and `picture`:

| Claim (`IDENTITY_CLAIMS`)                 | Holds                                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `userId` = `urn:stackra:user_id`          | the `usr_` public id                                                                   |
| `memberships` = `urn:stackra:memberships` | `[{ scopeId: "scp_…", path, name, roles }]`                                            |
| `scopePath` = `urn:stackra:scope_path`    | the scope the token was issued for; scope's `SCOPE_PATH_CLAIM`, read by its claim step |
| `permissions` = `urn:stackra:permissions` | the permission names held in that scope (presentation only)                            |

On ZITADEL the identity service's action adds them, mapping each organisation to its scope node. `sessionUserOf` maps
them to a `SessionUser`, whose memberships are the tenancy package's `TenantMembership`.

## On Cloudflare Workers

A service sent to Cloudflare Workers (ADR 0542) keeps a `./node` driver only when the driver lists `worker` in
`runtimes`; gen refuses the service (`worker_driver_not_loadable`) when the Worker would lose a production driver.
Two of identity's server drivers opt in:

| Port          | Driver     | On Workers                                                                                             |
| ------------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| `StepUpCheck` | `identity` | Runs. It reads only the call's assurance, `IdentityConfig` and the clock.                              |
| `ApiKeyStore` | `service`  | Runs. It reads identity through `ClientTransport` (`http` uses `fetch`); the cache is one per isolate. |

The `worker` tier proves both on real workerd: `pnpm turbo run test:worker --filter=@stackra/identity` bundles
`src/node/__tests__/fixtures/identity-worker.fixture.ts` with wrangler and runs it through Miniflare (no Cloudflare
account, no Postgres).

## Calls

Bind `SessionClientSessionDriver` as `@stackra/clients`' `ClientSession`: each call carries `Authorization: Bearer …`
on a PKCE session and the active scope's path as `X-Scope-Path`; `can(permission)` reads the user's permissions.

## Service principals: who may call a service

An inbound service-to-service call carries the calling service's own token. The receiver verifies it by JWKS, then asks
the `ServicePrincipals` port which principal the token's subject is. In a service that declares `@stackra/app` and
`@stackra/identity`, gen binds `ConfigServicePrincipalsDriver` (`config`), which reads the list from
`identity.service_principals`. Runway renders the list per receiving service from the principals the OS provisions, so
adding a caller is a configuration change, not a code change:

```ts
// what runway's config.identity.service_principals layer sets for the receiving service
export class ServicePrincipalsConfig extends BaseServicePrincipalsConfig {
  override principals = [
    { subject: "312909075212468632", id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w5", key: "pay.payments" },
  ];
}
```

The list holds ids and names only, never a key or a token. A subject appears once. An empty list, the default, refuses
every service token while user tokens still pass. The driver does no I/O and imports no Node-only module, so it runs on
the Workers target too.

## Service tokens: calling another service

A service's generated clients send its own token. In a service that declares `@stackra/app`, `@stackra/clients` and
`@stackra/identity`, gen binds the `ServiceTokens` port to the driver `ServiceTokensConfig.driver` names:

- `zitadel` (the default): the JWT profile (RFC 7523). The driver reads the service account's ZITADEL key file from the
  secret `IDENTITY_SERVICE_ACCOUNT_KEY` (PKCS#1, as ZITADEL issues it, or PKCS#8) and signs a short RS256 assertion with
  Web Crypto. The private key never goes on the wire.
- `client_credentials`: the fallback where a key file cannot be held. The driver reads `{ "clientId", "clientSecret" }`
  from the secret `IDENTITY_SERVICE_CLIENT_CREDENTIALS` and uses the OAuth client-credentials grant.

Both drivers live in the root entry and use only Web Crypto and `fetch`, so they run on Node and on the Workers target,
where the secret is a Worker secret the secret store reads. Both keep each audience's token until `skewSeconds` before it
expires. The config holds secret names only, never a key or a secret. The receiving side is the same for both.

## Deployed environments

In `preview`, `staging` and `production` (`STACKRA_ENVIRONMENT`, read from the runtime only) boot refuses the `memory`
approval challenges (`identity.approvalChallenges`) with `ConfigInvalidError`, naming the field and the runway key to
set (`refuseDevOnly` of `@stackra/config`, ADR 0541 amendment of 2026-12-09, STA-3944). Set the records driver your
product registers in runway for each deployed environment; `dev` and `test` keep the defaults. `sessionStore` keeps
`memory`: it is a client's sign-in flow, which gen picks per app, and on a service it holds no account.

## Testing

```ts
const session = fakeSession({ status: SessionStatus.SignedIn, memberships: 2 });
const [first, second] = session.user.memberships;
renderRoute(Routes.profile, { session }); // binds it as SessionService

const signedOut = fakeSession({
  status: SessionStatus.SignedOut,
  signIn: () => Promise.reject(SignInCancelledError.create()),
});
expect(signedOut.signIn).toHaveBeenCalled();

createTestingModule(NotificationsModule).override(
  IdentityResolver,
  fakeIdentity({ [customer.id]: { email: "a@acme.example", locale: "ar" } }),
);
```

The memory drivers and `SessionFake` take no constructor data, since gen reads every constructor parameter as an
injected class: `seed` sets what they hold and returns the instance
(`new MemoryVerificationDriver(clock).seed([VerificationKind.Company])`,
`new MemoryGuardianshipDriver().seed(links)`, `new MemorySessionStoreDriver().seed(user, true)`,
`new MemoryIdentityResolverDriver().seed(principals)`, `new SessionFake().seed({ status })`). `ZitadelIdpAdminDriver`
calls the global fetch, so a test stubs it with `vi.stubGlobal("fetch", ...)`.

A `Verification` driver runs each recorded case through `runVerificationCase`, which checks the recorded status,
reasons and provider reference and the port's rules: the kind is supported, an outage refuses
`verification_unavailable` (so `VerificationService` falls through), reasons are snake_case codes and empty when
verified, `checkedAt` is a real time, and no subject fact comes back in the answer.

```ts
const api = fakeIntegrationApi({ "POST /v2/session": { status: 200, body: recorded } });
const result = await runVerificationCase(new VendorVerificationDriver(api.connection), {
  id: "vendor.identity-verified",
  source: "vendor API reference, session decision",
  certification: "pending",
  request: {
    kind: VerificationKind.Identity,
    market: "sa",
    reference: "chk_1",
    subject,
    consented: true,
  },
  expect: { status: VerificationStatus.Verified },
});
expect(result.mismatches).toEqual([]);
```
