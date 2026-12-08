---
"@stackra/runway": minor
"@stackra/repo-checks": patch
---

A mobile build now fails before it goes to Apple when a linked native module lacks its iOS purpose string (STA-3692).
Apple scans the binary at upload and refuses a build that links a protected API without one (ITMS-90683), even when the
app never asks for the permission: `expo-file-system` links the photo library, for example.

- `@stackra/runway/node` exports `checkPurposeStrings({ modules, expo, locales })`. It reads the Info.plist keys each
  linked module needs (`LINKED_PURPOSE_STRINGS`). It finds the strings in `ios.infoPlist` and in the config plugins'
  options (`purposeStringsOf`; an option set to `false` removes its key). It requires a translation in every locale
  file `expo.locales` names. Each finding names the key, the module and, for a translation, the locale.
- `runMobileJob` runs the check on the template checkout before it writes or builds anything. It checks the
  modules the binary links (`linkedNativeModules`: the template's dependencies with the modules they bring in, so
  `expo` alone still counts `expo-file-system` through `BUNDLED_NATIVE_MODULES`), less the modules the disabled
  capability flags leave out, and refuses with a `RunwayInvalidError` per missing string.
- `@stackra/repo-checks`: `json-configs` allows an app's `locales/<locale>.json`, the strict JSON Expo reads for
  translated Info.plist strings.
- The Stackra mobile app ships a string for every permission its modules link, in English and Arabic
  (`locales/ar.json`). Its README explains how to add a module with its purpose strings.
