# @stackra/infra-mobile

<!--
Stackra file contract:
Purpose: the package's reader guide: the mobile release plan from the runways, its owner tasks, the Pulumi slice,
         the store-account resolution of the mobile job and the invite-first store accounts.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0171; ADR 0180; ADR 0344 (decision 11); ADR 0439 (decisions 7 and 8); app-shells D14;
                    ADR 0545 (proposed, #1602); STA-3666.
-->

Mobile release infrastructure (ADR 0171): the EAS project and environments, the App Store and Play records, the push
credentials and EAS-managed signing of a repository's mobile app, read from its runways, plus the slice of the
generated Pulumi program that resolves and checks those facts from the stack config.

**Tier:** `tier:lib` (`packages/infrastructure/infra-mobile`). Entries `.` (isomorphic, no Pulumi) and `./node` (the
Pulumi slice). Depends on `@stackra/contracts`, `@stackra/runway`, `@stackra/integrations` (its `./contracts`: `MobileStore`)
and `@pulumi/pulumi`.

## What is here

| Entry    | Symbol                                             | Use                                                                                                |
| -------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `.`      | `mobileInfraPlan(root, app, identity)`             | the release plan and its owner tasks from the root and mobile runways                              |
| `.`      | `MobileOwnerStep`                                  | the manual steps no API takes (enum of snake_case codes)                                           |
| `.`      | `storeAccountsOf(app, connected?)`                 | the account each store of a mobile app publishes under (managed or own)                            |
| `.`      | `storeInviteOf`, `checkStoreInvite`, `storeInviteSteps`, … | the invite-first store accounts: Play service-account invite, App Store App Manager invite |
| `.`      | `MobileInfraInvalidError`                          | every runway or stack config failure at once, with its path                                        |
| `.`      | `MobileHealthIndicatorDriver`, `InfraMobileConfig` | the `HealthIndicator` driver: the EAS update endpoint answers; its target is `config.infra_mobile` |
| `.`      | `MobileInfraPlan`, `MobileIdentity`, …             | types                                                                                              |
| `./node` | `mobileStack(plan)`                                | inside the Pulumi program: resolve every `ref:` fact and check its shape                           |

**Health timeout.** The health probe is one `GET` through `outboundFetch`, sent once and bounded by `healthTimeout`
(`config.infra_mobile`, a duration, `5s` by default, above zero and at most five minutes); a target that does not answer in
time reports `down` (ADR 0260 amendment 2026-12-09, STA-3923).

## Where the facts come from

| Fact                                        | Runway                                                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| EAS account and project                     | root `providers.expo.account`, `providers.expo.projectId`                                                                  |
| Apple team, App Store Connect app record    | root `providers.apple.teamId`, `providers.apple.ascAppId`                                                                  |
| Play developer account, app-signing SHA-256 | root `providers.google.playDeveloperId`, `appSigningSha256`                                                                |
| Signing mode (must be `eas-managed`)        | root `targets.eas.credentials`                                                                                             |
| Which environments ship through EAS         | root `environments.<env>.destinations.mobile: eas`                                                                         |
| Build profile, channel, EAS environment     | member `environments.<env>.mobile.{profile,channel}` (root channel as fallback), `release.mobile.profiles.<p>.environment` |
| Store submission per platform               | member `release.mobile.submit.{ios,android}`                                                                               |
| Bundle id, package, native surface ids      | the member's `stackra.config.ts` and `stackra.manifest.json` (the caller passes them)                                      |

The App Store record is needed only when the member submits to the App Store, and the Play facts only when it submits
to Play. Each environment that ships through EAS needs a profile, a channel and an EAS environment of its own (runway
syncs one EAS environment per runway environment, ADR 0173). A native surface's bundle id starts with the app's, and
the surfaces share one app group, `group.<bundleId>` (ADR 0344 decision 3, ADR 0345 decision 2).

```ts
import { mobileInfraPlan } from "@stackra/infra-mobile";
import { readRunway } from "@stackra/runway/node";

const plan = mobileInfraPlan(
  readRunway("runway.yaml", "root"),
  readRunway("apps/mobile/runway.yaml", "app"),
  {
    ios: { bundleId: "example.acme.mobile", surfaces: ["example.acme.mobile.widget"] },
    android: { package: "example.acme.mobile" },
  },
);

// .stackra/infra/index.ts (generated by `stackra infra gen`)
import { mobileStack } from "@stackra/infra-mobile/node";
export const mobile = mobileStack(plan); // ids resolved from Pulumi.<env>.yaml
```

## `ref:` values

A fact is a literal id (a private product repository may inline one) or `ref:<path>`, resolved from the private
stacks repository's Pulumi stack config (ADR 0171 decision 4, as amended by 0289 decision 9). The first dot of the
path is the namespace: `ref:expo.projectId` reads `expo:projectId`. An unset key fails `pulumi preview` naming it, and
a resolved value of the wrong shape (an EAS project id that is not a UUID, a team id that is not ten upper-case
characters, a fingerprint that is not 32 hex pairs) fails it with a `MobileInfraInvalidError`. These are ids, never
secret values (ADR 0173).

## Owner tasks

No Pulumi provider creates an EAS project, an App Store Connect app record or a Play app, and EAS itself registers
bundle ids, syncs their capabilities and holds the signing certificates and push keys (`targets.eas.credentials:
eas-managed`). So `mobileStack` creates no resource, and the plan lists what the owner does by hand (ADR 0344
decision 11), each with the stack config key its result goes under when the runway names it as a `ref:`:

| Step               | When               | What                                                                     |
| ------------------ | ------------------ | ------------------------------------------------------------------------ |
| `eas_project`      | always             | create the EAS project under the account; record its id                  |
| `apple_team`       | iOS                | record the Apple developer team id                                       |
| `app_store_record` | iOS, submitted     | create the App Store Connect app record; record its Apple ID             |
| `ios_signing`      | iOS, per bundle id | run `eas credentials` once (certificate, profile, a surface's app group) |
| `apns_key`         | iOS                | give EAS the APNs key Expo push sends with                               |
| `play_app`         | Android, submitted | create the Play app and upload its first build; record the account id    |
| `play_app_signing` | Android, submitted | record the Play app-signing certificate's SHA-256                        |
| `android_signing`  | Android            | run `eas credentials` once for the upload keystore                       |
| `fcm_key`          | Android            | give EAS the FCM V1 service-account key Expo push sends with             |

## Store accounts

`storeAccountsOf(app, connected)` gives the mobile job (`runMobileJob` in `@stackra/runway/node`) one account per
store the app targets (ADR 0439 decisions 7 and 8, app-shells D14). A scope that connected its own store account (a
Connection implementing `StoreAccountConnector`: an App Store Connect API key or a Google Play service account) gets
`{ owner: "scope", connection }` for that store; every other store publishes under the platform account the root
runway names in `mobile.<app>.stores.<apple|google>.account` (`{ owner: "platform", account }`). A merge-started build
passes no connections. A targeted store with neither fails with `stores.<apple|google>.account`. Ids only: the key is
read on the CI runner through the Connection's credential reference, never here.

```ts
import { storeAccountsOf } from "@stackra/infra-mobile";
import { MobileStore } from "@stackra/integrations/contracts";

storeAccountsOf(root.mobile!.shopper!, [
  { store: MobileStore.GooglePlay, connection: "conn_play" },
]);
// [{ store: "app_store", owner: "platform", account: "figentra" },
//  { store: "google_play", owner: "scope", connection: "conn_play" }]
```

The white-label mode check and the Apple 4.2.6 and 4.3 record are the job's, not this function's.

### Bring your own accounts (STA-3666)

A scope connects its own store accounts as two Connection kinds, under `IntegrationCategory.AppStores`:

| Kind | Fields | Secret (by vault name) | `check()` |
| ---- | ------ | ---------------------- | --------- |
| `AppStoreConnectConnection` | `keyId`, `issuerId` | `privateKey` (`ASC_API_PRIVATE_KEY`) | lists one app with a JWT signed by the key |
| `GooglePlayConnection` | `clientEmail`, `privateKeyId` | `privateKey` (`GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`) | trades the key for a token and asks about a probe package |

The connection store runs `check()` before it stores anything, keeps the private key encrypted under the scope and
never returns or logs it, and answers a lookup only for the running call's scope, so one tenant never reaches another's
accounts. Disconnecting a Connection destroys its credentials, and the next job does not find it. `findApp(appId)`
tells the console whether the account holds the app before a release.

`startScopeMobileJob` (`./node`) is the job a tenant starts: it reads the scope's connections
(`storeConnectionsOf`), refuses an `accounts: "own"` job a targeted store has no connection for, resolves each store
with `storeAccountsOf`, and hands the `white_label.build.requested.v1` event to Runway's white-label job. The event
carries the tenant's own bundle id and package name and its own EAS project (`eas.project`, with `slug` and `owner`
when they differ from `<project>-<app>` and the entry's account); Runway writes them into that build's Expo config.
The OS fills `eas` from the scope's own record, never from text the tenant types: the build runs with the platform's
Expo token, so a tenant-chosen project id could reach another tenant's project.

Runway checks an own-account build against ADR 0545 (the Connection is in the vault, its Apple team is not the
platform's, the listing names the member, the distinctness answers are recorded) through its own `connections` port.
Pass that port as `connectionFacts` (`MobileConnectionLookup`); `startScopeMobileJob` hands it on, and keeps its own
`connections` for the scope's `ConnectionStore`. Without `connectionFacts`, Runway refuses an own-account build.

Setting a tenant up, once:

1. The tenant creates its app records (App Store Connect, Play Console) under its own ids, and an EAS project in its
   own Expo account (`<project>-<app>`, or a slug the event names).
2. In the console it connects its App Store Connect API key and its Play service account; each is checked before it
   is stored.
3. Its builds then start from the OS event with `accounts: "own"`.

A tenant without its own accounts does not get its own branded binary under the platform's accounts: the white-label
job refuses it under the platform's App Store account always, and under its Google Play account unless the product
turns on `whiteLabel.platform.playMemberBinaries` (ADR 0545). Such a tenant joins the product's picker app instead. Nothing here submits to a store: the store
workflow does, and only in a live run.

## Invite-first store accounts

A member brings their own store account the way a cloud provider connection works: **invite first, key upload second**
(STA-3666, the owner's note of 8 Dec 2026). The record is a plain `StoreInvite` the OS keeps in the running scope's own
store; the functions here move it and never call a store (the `StoreAccessProbe` port does, built by the caller).

| State           | Meaning                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------- |
| `not_connected` | no invite yet                                                                             |
| `invited`       | the member has the steps; the store does not yet show every app the scope named           |
| `verified`      | the last `checkStoreInvite` saw every app, and no other scope holds any of them           |
| `revoked`       | the member disconnected (`revokeStoreInvite`), or a check found the access or key removed |

**Google Play.** The product owns the publishing service accounts, **one per scope**, in its own Google Cloud project;
`playServiceAccountEmail({ accountId, projectId })` gives the e-mail of the scope's account. The member, in Play
Console: Users and permissions, Invite new users with that e-mail, App permissions for each app (release to testing
tracks and to production), send. Nothing secret is exchanged. `checkStoreInvite` asks the probe, signed with that
scope's account key, whether it can release each package (a validated, never committed track update). One account per
scope is what proves isolation: Play package names are public, and with one account shared by every scope, scope B
could name scope A's package and pass on A's grant. `StoreAppClaims` is a second guard: each releasable app is claimed
for one scope at once, atomically, and released when the scope's invite is revoked. Google Cloud allows 100 service
accounts per project by default; ask for a quota increase (IAM, Quotas) or spread scopes over several projects before
that. The scope's service-account key is the platform's, sealed per scope; on revoke the operator deletes it and the
account. A refused platform key raises `StoreInviteRefusedError` (`publisher_key_refused`),
an operator fault.

**App Store.** The member, in App Store Connect: Users and Access, add the product's publishing Apple Account as **App
Manager** with Access to Certificates, Identifiers & Profiles and Generate Individual API Keys, pick the apps, send,
then `markStoreInviteSent`. The platform accepts the invite, creates an individual API key in that team, seals the
`.p8` text in the scope's secret store and records only its id and vault name (`recordAppStoreKey`). The key lives in
the member's team, so it reaches only that member's apps. An individual key signs its JWT with `sub: "user"` and no
issuer. A key the store refuses on two checks in a row turns the invite `revoked`; one refusal only marks it, so a
passing fault does not end the setup. App Store Connect invitations expire: if the platform has not accepted in time,
the member sends a new one. A revoked invite (Disconnect or a check) still names its key, so the caller deletes the
sealed key from the vault and revokes it in App Store Connect.

Other modules read the state through the `StoreAccountStatusReader` port, bound to the running scope:
`storeAccountStatusOf(store, invite?)` turns a saved invite into a `StoreAccountStatusView` (state, `isUsable`, the next
step and who takes it, the apps and the times), with no e-mail and no key reference in it. The requirements checklist
(STA-3735) reads it this way; refreshing the state is `checkStoreInvite`'s, never a reader's.

`storeInviteSteps(store, invite)` lists the steps (codes, who takes each, the e-mail to copy, done or not) and the next
one; `StoreAccountConnection` in `@stackra/ui` renders them in seven languages, right to left in Arabic.

```ts
import { checkStoreInvite, playServiceAccountEmail, storeInviteOf, storeInviteSteps } from "@stackra/infra-mobile";
import { MobileStore } from "@stackra/integrations/contracts";

const invite = storeInviteOf({
  store: MobileStore.GooglePlay,
  scopeId,
  inviteEmail: playServiceAccountEmail({ accountId: "pub-scp-acme", projectId: "acme-publish" }),
  apps: ["com.acme.field"],
  addedBy: memberId,
  at: new Date(),
});
const checked = await checkStoreInvite(invite, { scopeId, probe, claims, at: new Date() });
const { steps, next } = storeInviteSteps(MobileStore.GooglePlay, checked);
```

The key-upload half (the member supplies a Team API key or a service-account JSON key) is the two Connection kinds in
"Bring your own accounts" above; the invite records join `storeAccountsOf` in a later change. Written from Apple's and
Google's public help; not yet tried against a real account.

### Whose account a white-label app uses

Managed (the platform's accounts) or the member's own is decided in ADR 0545, _White-label apps: one picker app under
Figentra's Apple account, branded apps under the member's own_ (proposed in
[stackra-inc/stackra#1602](https://github.com/stackra-inc/stackra/pull/1602), STA-3667). It recommends that a member's
branded app ship only under the member's own Apple and Google accounts, because Apple guideline 4.2.6 rejects template
apps a service submits for its clients; these invites are how a member gives Runway that access. Until 0545 is
accepted, `runMobileJob` keeps today's Apple 4.2.6 and 4.3 record check.

## Not here

- Syncing runway `vars` into EAS environments, and creating a custom EAS environment such as `staging`: runway's deploy
  step (ADR 0173 decision 1).
- `eas.json` and the Expo app config: gen (ADR 0295, 0345).
- The store checklist of screenshots and availability switches: gen (ADR 0325 rule 9).
- Update channels: EAS creates a channel on the first build or update that names it.
- Agents run `pulumi preview` at most; `pulumi up` is the owner's.
