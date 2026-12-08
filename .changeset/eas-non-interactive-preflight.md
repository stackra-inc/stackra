---
"@stackra/runway": minor
---

Check the whole non-interactive EAS sequence before a build or submit (STA-3701).

- `runway eas preflight <app>` checks, for the platform and action: `submit.<profile>.ios.ascAppId` in `eas.json`, an
  App Store Connect API key (named in the submit profile, or linked on Expo and recorded as
  `mobile.<app>.eas.ascApiKey: expo`), the Apple team id and type (`identity.ios.team`, `eas.appleTeamType`), and the
  first Android upload by hand (`stores.google.firstUpload: done`). It names each missing step with its fix and exits 1,
  and notes a capability change since `--since` so the profile is refreshed.
- `EasProviderDriver` takes `preflight` (run before a store build and before a submit; an error stops the job before
  eas runs) and `env` (the Apple team variables, passed to `eas build` and `eas submit`).
- New exports: `easPreflight`, `appleTeamEnvOf`, `EAS_SEQUENCE`, `EasSequenceStep`, `APPLE_TEAM_TYPES` and the type
  `EasPreflightFinding`.
