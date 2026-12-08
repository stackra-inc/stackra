<!--
Stackra file contract:
Purpose: what @stackra/stackra-mobile is: the stackra/mobile@0 shell line any Stackra app's phone app builds from.
Boundary: this member only; the release mechanism is ADR 0481, the template and capability rules ADR 0439.
Runtime: react-native
Governing contract: ADR 0436; ADR 0439; ADR 0441; ADR 0481; ADR 0482.
-->

# @stackra/stackra-mobile

The Stackra mobile shell, line **`stackra/mobile@0`**: an Expo app with HeroUI Native that any Stackra app, including
one made by an outside customer, builds its phone app from. It is MIT, holds no Figentra code or secrets, and needs no
Figentra licence or access. An app holds no mobile source for it: it names the line in a root `runway.yaml` mobile
entry, and its packages add the screens.

```yaml
mobile:
  field:
    template: stackra/mobile@0
    packages: ["@acme/field"] # each has a ./native entry
    identity:
      name: { en: Acme Field, ar: أكمي الميداني }
      ios: { bundleId: com.acme.field }
      android: { package: com.acme.field }
    capabilities: [camera, location]
    stores: { apple: { account: acme }, google: { account: acme } }
    eas: { project: <EAS project id>, channel: production }
```

`stackra build --product` checks the line out into `.stackra/mobile/<app>/` (the installed `@stackra/stackra-mobile`,
else the registry at the CLI's release), writes the Expo config from the entry (ids, name, scheme, EAS project, the
capability flags), writes `src/products/product-modules.ts` with one import per package, and starts the EAS build;
`--dry-run` writes the checkout and records the EAS call instead. Runway's store workflow (`runway-store.yml`) builds
and submits from that checkout to TestFlight and the Play internal track. No hand-made EAS setup is needed.

## How a screen gets in

A package's `./native` entry exports `register(shell)` (or a default function):

```ts
import type { MobileShell } from "@stackra/stackra-mobile/shell";

export function register(shell: MobileShell) {
  shell.screen({ name: "orders", title: { en: "Orders", ar: "الطلبات" }, component: OrdersScreen, order: 1 });
  if (shell.capabilities.includes("camera"))
    shell.screen({ name: "scan", title: { en: "Scan", ar: "مسح" }, component: ScanScreen });
}
```

The shell registers every package once at start (`src/shell/functions/collect-screens.function.ts`), shows its home
list and pushes each screen on a native stack. A package that throws, or a screen with a bad or repeated name, is
listed on the home screen and skipped; the others still load.

## Capabilities

`capabilities.json` is the line's catalogue: `camera`, `location`, `notifications`, `biometrics` and `photos`, each
with its native module, config plugin, iOS usage strings and Android permissions. A build keeps only the flags its
entry lists; every other module is left out of autolinking and its permissions are blocked (ADR 0439 decision 3), so
the store sees only what the app uses. A new capability is a change to this line.

## Language and direction

The shell's own words are English and Arabic (`src/shell/constants/shell-messages.constant.ts`); it picks the first of
the device's languages it ships and lays out right to left for Arabic. A product's screens bring their own text.
The iOS permission prompts of every capability are worded in Arabic too (`locales/ar.json`, which `app.json` names), so
an Arabic device never shows an English prompt; a new capability with a prompt adds its Arabic line there.

## Running it

- **Expo Go:** `pnpm dev` in a checkout (or `stackra dev` at the app root, which prepares one). Every native module
  the shell itself uses ships in Expo Go.
- **EAS:** through Runway as above; the store accounts are the entry's `stores`, or a tenant's own connected accounts
  for a white-label build.

## `stackra/mobile@0` and `os/mobile@3`

| | `stackra/mobile@0` | `os/mobile@3` |
| --- | --- | --- |
| Owner and licence | Stackra, MIT, public | Figentra OS, restricted |
| Who may use it | anyone with a Stackra app | Figentra's own products |
| Chrome | a home list and a native stack | the OS app chrome (tabs, account, offline documents) |
| Packages | `@stackra/*` free components only | Figentra product packages |

Both are template lines with the same Runway contract (`app.json`, `capabilities.json`, `eas.json`,
`src/products/product-modules.ts`), so a runway entry moves between them by changing `template`. This line does not
change `os/mobile@3`.
