# @figentra/mobile

<!-- Stackra file contract. Purpose: the reader guide of the mobile app. Boundary: documentation only; the code wins on any difference. Runtime: none. Governing contract: ADR 0461 (decision 3); ADR 0310 (decision 6). -->

Stackra's iOS and Android app: Expo SDK 57 with **code-based** React Navigation (no `app/` folder, no expo-router),
HeroUI Native + Uniwind for UI, and iOS 26 Liquid Glass from native components.

| Command                                        | Does                                                          |
| ---------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                     | Start Metro (`expo start`)                                    |
| `pnpm ios` / `pnpm android`                    | Build a dev client and run it (Xcode / Android Studio needed) |
| `pnpm build`                                   | `expo export` iOS + Android bundles to `dist/`                |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | The usual checks                                              |
| `pnpm doctor`                                  | `expo install --check` — native versions match the SDK        |

## Release config

`app.json` and `eas.json` follow the shape `stackra gen` emits for a template app, by hand (this app has no
`stackra.config.ts`):

- EAS profiles `development` (simulator), `development-device`, `preview` (internal APK), `staging` and `production`
  (store, auto-incremented), each on its own EAS Update channel and EAS environment. `submit.production` sends Android
  to the Play internal track with the gitignored `.stackra/store/play-service-account.json`.
- `runtimeVersion` uses the `fingerprint` policy. OTA updates are off (`updates.enabled: false`) until the app is
  linked to an EAS project: `eas init` then `eas update:configure` add the project id and the update URL.
- `ios.privacyManifests`: no tracking, no collected data (matches `store/data-collection.yaml`), and the
  required-reason APIs React Native and the Expo modules call. The app reads the App Tracking Transparency answer but
  never asks; it still carries the tracking purpose string, because `expo-tracking-transparency` links the API.
- `android.blockedPermissions`: the microphone (the camera never records audio on Android) and the advertising id.

## Purpose strings

Apple refuses an upload whose binary links a protected API without its purpose string (ITMS-90683), even when the
app never asks for the permission: `expo-file-system` links the photo library, for example. So `app.json` carries a
purpose string for every permission a module in `package.json` links, in English (`ios.infoPlist` or the module's
config plugin options) and in Arabic (`locales/ar.json`, named by `expo.locales`).

Runway's `checkPurposeStrings` checks this. It runs in core's tests against this app
(`check-purpose-strings.function.test.ts`) and in Runway's mobile job before a build starts, so a missing string
fails before the upload, with the key and the module that needs it.

To add a native module:

1. Add it to `package.json`.
2. If it links a protected API, add its Info.plist key to Runway's `LINKED_PURPOSE_STRINGS`
   (`packages/developer/runway/src/node/constants/linked-purpose-strings.constant.ts`). Apple's refusal names the key.
3. Write the English string, in the module's config plugin options when it has them (Runway's
   `PLUGIN_PURPOSE_OPTIONS` lists them), else in `ios.infoPlist`. Never set an option to `false` for a key the module
   needs: the plugin then removes the key.
4. Add the Arabic string under the same key in `locales/ar.json`.
5. Say only what the app does: when it uses the permission, and that the person can say no.

## Structure

```text
src/
├── main.ts                    registerRootComponent(App)
├── app.tsx                    boots the container, then ContainerProvider → I18nProvider (the phone's language
│                              and region; setLocale saves account.locale) → gestures → safe area →
│                              DesignSystemProvider (HeroUI Native, scheme, direction, maxFontScale) →
│                              NavigationContainer (theme, linking, direction); re-reads the phone on each
│                              return to the foreground
├── boot/                      the container (overrides until gen's wiring), the app's SystemSettings driver,
│                              followSystem (Android channels, ATT into consent), the phone's region, the
│                              catalogues (appMessages) and the share redirect that opens the share inbox
├── global.css                 Tailwind + Uniwind + HeroUI Native styles
├── navigation/
│   ├── types.ts               every route + params (RootStackParamList, TabParamList, SettingsStackParamList, …)
│   ├── linking.ts             deep links: stackra://items/<id> → Item, stackra://design-system[/free/<name>],
│   │                          stackra://search (development builds), stackra://expo-sharing → ShareInbox
│   ├── header-options.ts      transparent native-stack headers (Liquid Glass) + large titles
│   ├── root-navigator.tsx     native stack: Tabs, Item (dynamic), ShareInbox
│   └── tab-navigator.tsx      native tab bar (UITabBarController) with one stack per tab; the Home stack
│                              also holds the design-system review pages; the bar minimizes on scroll (iOS 26) and
│                              development builds add a Search tab in the search role
├── enums/                     ComponentCategory (the catalogue order)
├── screens/                   one file per screen
│   ├── design-system-screen.tsx        index of the review area: scheme + direction switchers, list by category
│   ├── design-system-components.ts     the one list (category, title, route, screen) the index and stack read
│   ├── search-screen.tsx               the Search tab: the review area's search, opening pages in the Home tab
│   ├── share-inbox-screen.tsx          what other apps shared: keep a file on the phone, then Done
│   └── free/<name>-screen.tsx          one review page per @stackra/ui/native component
└── components/ui/             Screen (scroll container), Section, Sample, ChoiceGroup, ReviewIcons (the review area's icons),
                               useInsetSheet (HeroUI inset bottom-sheet props)
```

## Design-system review area

The Home tab (`stackra://design-system`; development builds only, release builds show the Home screen) is the mobile twin of `apps/playground`: switch the colour
scheme (Light, Dark, System) and the direction (English LTR, العربية RTL), then open a component page
(`stackra://design-system/free/<name>`). To add a component, add its route to `HomeStackParamList`, its page under
`src/screens/`, and one row to `DESIGN_SYSTEM_COMPONENTS` with its category; the landing, the Search tab and the Home stack read that list.
The index lists one section per category (Foundations to AI, empty ones hidden), each alphabetical. Free components
only: `@stackra-pro/ui` lives in figentra/stackra-pro (ADR 0461) and this app never imports it. Bottom sheets use HeroUI's inset
style through `useInsetSheet()`.

`metro.config.js` reads `@stackra/ui` as source (the `@stackra/source` condition), resolves the
packages' `#` imports, and pins `react`, `react-native`, HeroUI Native and the other native singletons to this app's
copy, because the workspace packages have their own `node_modules` with the web catalog's React.

## Adding a screen

1. Add it to the right param list in `navigation/types.ts` (params are typed there, once).
2. Register it in a navigator (`root-navigator.tsx` for full-screen, a tab stack for in-tab).
3. If it should open from a URL, add its path to `navigation/linking.ts`.
