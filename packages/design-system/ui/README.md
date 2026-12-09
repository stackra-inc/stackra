# @stackra/ui

<!--
Stackra file contract:
Purpose: the package's reader guide: its entries, the provider, each component family and its own catalogue words.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0004 §1; ADR 0294; ADR 0403.
-->

Stackra Design System components: one component API, contracts shared, HeroUI v3 on web, HeroUI Native and Uniwind on native.

**Tier:** `tier:lib` (`packages/design-system/ui`). Part of the Stackra Design System (ADR 0302), laid out in the
programming model v3 (ADR 0294, 0295).

Every component exists once as a contract (`src/contracts`) and twice as an implementation: `./react` on HeroUI v3,
`./native` on HeroUI Native with Uniwind. The contract is shared; the component code is not (ADR 0165, ADR 0227).
Today the package holds the shared types, the two providers and the first components (`Icon`, `Text`, `Heading`, `Button`, `IconButton`, `CloseButton`, `Link`, `Surface`, `Card`, `Separator`, `Chip`, `StatusBadge`, `Badge`, `Avatar`, `Spinner`, `Skeleton`, `SkeletonGroup`, `Checkbox`, `CheckboxGroup`, `ComboBox`, `Description`, `FieldError`, `Form`, `FormField`, `FormSection`, `InputGroup`, `Label`, `RadioGroup`, `SearchField`, `Select`, `Switch`, `TagGroup`, `TextArea`, `TextField`, and the wave 4 overlays and feedback the wave 5 data primitives and the wave 6 shell: `Modal`, `Drawer`, `AlertDialog`, `ConfirmationProvider`, `useConfirmation`, `LeaveConfirmation`, `Menu`, `ActionMenu`, `Popover`, `Tooltip`, `Alert`, `toast`, `ToastProvider`, `ProgressBar`, `ProgressCircle`, `Table`, `List`, `ListItem`, `PropertyList`, `Tabs`, `Accordion`, `CursorPagination`, `Breadcrumbs`, `EmptyState`, `ErrorState`, `PageSkeleton`, `AppShell`, `Sidebar`, `NavigationList`, `AppHeader`, `PageHeader`, `Section`, `SingleColumnLayout`, `TwoColumnLayout`, `Screen`, `NavigationHeader`, `TabBar`, and on the web `DataTable`, `BulkActionBar`, `FilterBar`, `EntityPicker`, `NumberField`, `DateField` and `DatePicker`);
the rest of the catalogue follows one at a time (ADR 0303).

## Wrap the app

```tsx
// Web: inside the router; the app's CSS imports tailwindcss, @heroui/styles and a @stackra/tokens theme.
import { DesignSystemProvider } from "@stackra/ui/react";

<DesignSystemProvider defaultColorScheme="system" defaultLocale="en">
  <App />
</DesignSystemProvider>;
```

```tsx
// Native: inside GestureHandlerRootView and SafeAreaProvider, as HeroUI Native requires; the Uniwind entry CSS
// imports heroui-native/styles and a @stackra/tokens native theme.
import { DesignSystemProvider } from "@stackra/ui/native";

<DesignSystemProvider locale="ar">
  <App />
</DesignSystemProvider>;
```

`DesignSystemProviderProps` is the same on both runtimes:

| Prop                                                       | Does                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| `colorScheme`, `defaultColorScheme`, `onColorSchemeChange` | `light`, `dark` or `system` (the default), controlled or uncontrolled    |
| `locale`, `defaultLocale`, `onLocaleChange`                | a BCP 47 locale (default `en`), controlled or uncontrolled               |
| `direction`                                                | `ltr` or `rtl`; derived from the locale with `directionOf` when left out |
| `theme`                                                    | the name of the theme the app loads (default `stackra`)                  |
| `maxFontScale`                                             | native only: the cap on the device's text size; none by default          |

`useDesignSystem()` returns `colorScheme`, `resolvedColorScheme` (light or dark on screen), `locale`, `direction`,
`theme`, `setColorScheme` and `setLocale`.

- **Web** puts `.dark` / `.light` and `data-theme` on `<html>` (HeroUI v3's switch), follows `prefers-color-scheme`
  while the scheme is `system`, sets `lang` and `dir`, and wraps the app in React Aria's `I18nProvider`
  (`react-aria-components`, the version HeroUI 3.2.6 uses), which HeroUI components read. React Aria takes its
  direction from the locale alone, so when `direction` contradicts the locale it is given the locale with a script of
  that direction (`ar` read left to right is `ar-Latn`), and arrow keys follow the document's `dir`.
- **Native** calls `Uniwind.setTheme` and `Appearance.setColorScheme` (`unspecified` for `system`) in a layout
  effect, before the first frame is shown, so native headers, the tab bar, Liquid Glass and the status bar follow the
  chosen scheme too; on unmount it gives the interface style back to the device. It reads the resolved theme back with
  `useUniwind`, wraps the subtree in a `flex: 1` View with the Yoga `direction` (Uniwind's `LayoutDirection` alone is
  `display: contents` and only scopes the `rtl:` and `ltr:` variants), and passes `config.isRTL` to
  `HeroUINativeProvider`. Screens and modals rendered below the provider inherit the direction; UIKit chrome does not,
  so the app passes `useDesignSystem().direction` to NavigationContainer's `direction` (header, back button, swipe
  back) and to the native tabs' `layoutDirection`. The provider owns the interface style while mounted, so it replaces
  an `Appearance` preference the host set itself, and its `flex: 1` View expects a parent that fills the screen (FR-095).
  The provider never calls `I18nManager.forceRTL`. Text and text inputs always scale with the device's text size
  (Dynamic Type, Android font scale), up to `maxFontScale` when an app sets one (`maxFontSizeMultiplier` in HeroUI
  Native's `textProps` and `textInputProps`); reduce motion is always followed through HeroUI Native and Reanimated.

## Own words (catalogue)

Every word a component says by default (a back button's name, "Showing 2 items", a filter chip's "Remove filter
Status") is a key in `assets/lang/<locale>/ui.json`, shipped in seven languages (ADR 0403), never an English constant
in the component. A `label` the caller passes always wins. `useCatalogueText(english)`, exported from `./react` and
`./native`, answers from the nearest `@stackra/i18n` `I18nProvider`, or from the English catalogue when none is mounted
or it has no message for the key; @stackra-pro/ui and any package with its own catalogue pass their own English. It
lives in the shared React layer (`src/react/hooks/`, which `native/` composes), not in `core/`, so core never imports
`@stackra/i18n/react` (ADR 0004 §1). `pnpm validate` checks every locale for the keys and the ICU placeholders English
has.

## Entry points

| Import                  | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Exports today                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `@stackra/ui`           | `src/config/` and `src/core/`: `UiConfig`, `directionOf`, `ICON_SIZES`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `src/core/index.ts` (stand-in)                     |
| `@stackra/ui/contracts` | `Size`, `Variant`, `ColorScheme`, `Direction`, `DesignSystemProviderProps`, `DesignSystemState`, `TextTone`, `TextType`, `TextAlign`, `HeadingType`, `HeadingLevel`, `IconContractProps`, `IconSlot`, `TypographyContractProps`, `TextContractProps`, `HeadingContractProps`, `SurfaceVariant`, `SeparatorVariant`, `Orientation`, `ChipVariant`, `FeedbackTone`, `BadgeVariant`, `BadgePlacement`, `AvatarVariant`, `AvatarShape`, `SkeletonAnimation`, `ControlVariant`, `TagVariant`, `TextFieldType`, `TextFieldVariant`, `FieldContractProps`, `ChoiceOption`, `SelectItem`, `TagItem`, `FormFieldBinding` and the `Surface`, `Card`, `CardTitle`, `Separator`, `Chip`, `StatusBadge`, `Badge`, `BadgeAnchor`, `Avatar`, `Spinner`, `Skeleton`, `SkeletonGroup` and the field (`TextField`, `TextArea`, `InputGroup`, `SearchField`, `Select`, `ComboBox`, `TagGroup`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Label`, `Description`, `FieldError`, `Form`, `FormField`, `FormSection`) and `Reveal` contract props                                                                                                                                                                                                                                | `src/contracts/index.ts` (stand-in)                |
| `@stackra/ui/form`      | the platform-neutral form engine: `schemaResolver`, `schemaDefaults`, `useSchemaFormHandle`, `useSchemaField`, `SchemaFormHandle`, `SchemaFormOptions`; apps take `useSchemaForm` and `Field` from their renderer entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `src/form/index.ts` (stand-in)                     |
| `@stackra/ui/react`     | `DesignSystemProvider`, `useDesignSystem`, `Icon`, `Text`, `Heading`, `Surface`, `Card`, `Separator`, `Chip`, `StatusBadge`, `Badge`, `Avatar`, `Spinner`, `Skeleton`, `SkeletonGroup`, `Checkbox`, `CheckboxGroup`, `ComboBox`, `Description`, `FieldError`, `Form`, `FormField`, `FormSection`, `InputGroup`, `Label`, `RadioGroup`, `SearchField`, `Select`, `Switch`, `TagGroup`, `TextArea`, `TextField`, `Modal`, `Drawer`, `AlertDialog`, `ConfirmationProvider`, `useConfirmation`, `LeaveConfirmation`, `Menu`, `ActionMenu`, `Popover`, `Tooltip`, `Alert`, `toast`, `ToastProvider`, `ProgressBar`, `ProgressCircle`, `Table`, `List`, `ListItem`, `PropertyList`, `Tabs`, `Accordion`, `CursorPagination`, `Breadcrumbs`, `EmptyState`, `ErrorState`, `PageSkeleton`, `AppShell`, `Sidebar`, `NavigationList`, `AppHeader`, `PageHeader`, `Section`, `SingleColumnLayout`, `TwoColumnLayout`, `Screen`, `NavigationHeader`, `DataTable`, `BulkActionBar`, `FilterBar`, `EntityPicker`, `NumberField`, `DateField`, `DatePicker`, `Reveal`, `useSchemaForm`, `Field`, `CheckboxField`, `TextAreaField`, `Turnstile`, `Dropdown`, `Kbd`, `Stat`, `Component`, `EnvironmentBanner`, `AiMark`, `ModeSwitch` (and their `*Props`) on HeroUI v3 | `src/react/index.ts` (stand-in)                    |
| `@stackra/ui/rich-text` | `RichTextEditor`, `RichTextEditorProps`, `RichTextContribution`, `RichTextToolbarItem`: the web rich-text editor on TipTap, needing the optional `@tiptap/*` peers; import it from here, not from `./react` (STA-1895)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `src/react/rich-text-editor/index.ts` (stand-in)   |
| `@stackra/ui/native`    | `DesignSystemProvider`, `useDesignSystem`, `Icon`, `Text`, `Heading`, `Surface`, `Card`, `Separator`, `Chip`, `StatusBadge`, `Badge`, `Avatar`, `Spinner`, `Skeleton`, `SkeletonGroup`, `Checkbox`, `CheckboxGroup`, `ComboBox`, `Description`, `FieldError`, `Form`, `FormField`, `FormSection`, `InputGroup`, `Label`, `RadioGroup`, `SearchField`, `Select`, `Switch`, `TagGroup`, `TextArea`, `TextField`, `Modal`, `Drawer`, `AlertDialog`, `ConfirmationProvider`, `useConfirmation`, `LeaveConfirmation`, `Menu`, `ActionMenu`, `Popover`, `Tooltip`, `Alert`, `toast`, `ToastProvider`, `ProgressBar`, `ProgressCircle`, `Table`, `List`, `ListItem`, `PropertyList`, `Tabs`, `Accordion`, `CursorPagination`, `Breadcrumbs`, `EmptyState`, `ErrorState`, `PageSkeleton`, `AppShell`, `Sidebar`, `NavigationList`, `AppHeader`, `PageHeader`, `Section`, `SingleColumnLayout`, `TwoColumnLayout`, `Screen`, `NavigationHeader`, `TabBar`, `Reveal`, `useSchemaForm`, `SchemaForm`, `Field`, `Stat`, `Component`, `tabBarIcon`, `ListGroup`, `PressableFeedback`, `useThemeColor`, `useToast` (and their `*Props`) on HeroUI Native and Uniwind                                                                                                | `src/native/index.ts` (stand-in)                   |
| `@stackra/ui/node`      | `UiModule`, the root module                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `src/node/ui.module.ts`                            |
| `@stackra/ui/testing`   | `FakeConfirmationProvider`: answers every `useConfirmation()` question at once, for consumers' tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `src/testing/fakes/fake-confirmation-provider.tsx` |
| `@stackra/ui/assets/*`  | `assets/`: static files (`public/`, `lang/`, …) at the package root (ADR 0234)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | not yet: exported with its first file              |

The stand-in barrels are replaced when `stackra gen` writes the entry barrels (STA-339). `exports` point at source
through the `@stackra/source` condition; `tsdown` builds `dist/` for publishing (ADR 0025).

The UI libraries are optional peer dependencies, each needed only by its entry: `react-aria-components`,
`lucide-react` and `motion` (`Reveal`, and `List`, which reveals its rows with it) for `./react` (and `@heroui/react`
for its components), `heroui-native`, `uniwind`,
`lucide-react-native`, `react-native-svg` and `react-native-reanimated` (the native progress indicators and `Reveal`) and `react-native` for `./native` (the native provider mounts a `LucideProvider`, so
`lucide-react-native` is needed by the whole entry; `Button`, `IconButton` and `CloseButton` draw their quiet variants
on Liquid Glass through `expo-glass-effect` on iOS 26 and later, solid elsewhere and under reduced transparency or
more contrast, ADR 0319). `react` and `react-hook-form` are needed by both, and are not optional: `FormField` is exported from both entries and
imports `react-hook-form`, so an app that imports either entry resolves it at build. The schema forms of `./form` read
the registered schema through `@stackra/validation` and type it with `zod`, both plain dependencies.

`@gorhom/bottom-sheet` is an optional peer of `heroui-native`, and so of this package, which declares it as one
(`^5.2.9`, the range `heroui-native` asks for), so a package manager checks its version. With it, the
native `Drawer` and `Sheet` are HeroUI Native's `BottomSheet` (drag, snap points, pan down to close) and a `Select`,
`ComboBox`, `ModelPicker`, `MoneyField` currency picker or `Menu` that asks for `presentation="bottom-sheet"` opens as
that sheet. Without it, `Drawer` and `Sheet` open as a React Native `Modal` sheet with the same props (the backdrop,
`isDismissable`, `label`, a modal container for screen readers and the bottom safe area), which does not drag or snap,
and those pickers open as HeroUI Native's dialog (a `Menu`, its popover). Install it, with
`react-native-gesture-handler`, for the full sheet (STA-3590). `BottomSheetLayer` and `sheetPresentation` in
`src/native/bottom-sheet-layer/` are the one place that choice is made.

`Dropdown`, like `Card`, `Modal` and `Drawer`, carries an explicit compound type (`typeof DropdownRoot & DropdownParts`),
so the declaration build names HeroUI's own parts (STA-1220).

## Contracts

The shared values are frozen tuples with a type of the same name, verified against HeroUI v3 (`@heroui/styles`
3.2.6) and HeroUI Native 1.0.10: `Size` (`sm`, `md`, `lg`), `Variant` (`primary`, `secondary`, `tertiary`, the variants both runtimes share; a
component adds its own), `ColorScheme` (`light`, `dark`, `system`) and `Direction` (`ltr`, `rtl`). The tone is the one
`Tone` of `@stackra/contracts` (`default`, `accent`, `success`, `warning`, `danger`, HeroUI's colour roles), an
`Enum.of` value: iterate it with `Enum.values(Tone)`. `ErrorStateKind` (`unauthenticated`, `forbidden`, `not-found`,
`unexpected`) is what an `ErrorState` shows, not `@stackra/errors`' `ErrorKind`; `AriaSortDirection` (`ascending`,
`descending`) is the `aria-sort` spelling, not the `asc`/`desc` wire code of contracts' `SortDirection` (STA-1383).

Text and Heading add `TextTone` (the shared tones plus `muted`), `TextType` (`body`, `small`, `caption`, the theme's
token names), `TextAlign`, `HeadingType` (`h1` to `h6`) and `HeadingLevel` (1 to 6).

## Icons

`Icon` draws an icon by name (`<Icon name="chevron-right" />`), at a Stackra size and in a theme colour. The name is an
`IconName` from `@stackra/icons/contracts`: a Lucide name, a Stackra alias or a namespaced custom name such as
`loyalty::points-badge`. `Icon` resolves it through the nearest `IconRegistryProvider` of `@stackra/icons`; a name no
registry holds draws nothing and, in development, warns once naming the icon, so register every icon the app draws.
`IconComponent` and `IconComponentProps` (the shape a registry holds, and the props a custom SVG component must spread
onto its root so `Icon` can hide, label, tint and mirror it) live in `@stackra/icons/contracts`.

| Prop              | Does                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| `name`            | the `IconName` to draw (required)                                                                        |
| `size`            | `sm` 16 px, `md` 20 px (the default) or `lg` 24 px; left out inside a holder, it takes the holder's size |
| `tone`            | a colour role, `TextTone`; left out, the icon takes the colour of its surroundings                       |
| `label`           | what the icon means; left out or empty the icon is decorative and hidden from assistive technology       |
| `isMirroredInRtl` | draw it mirrored in right-to-left text: arrows, chevrons and other icons that point the reading way      |

Every other SVG prop passes through. Mirror an icon that points along the reading line (`ChevronRight`, `ArrowRight`,
`SendHorizontal`, `Undo2`, `ExternalLink`, `LogIn`, `LogOut`); never one that depicts an object, a check, time or
media (`Check`, `Search`, `Plus`, `Clock`, `Play`, `Heart`, `Star`, logos). Do not also swap the component by direction.

An icon slot of another component (`icon`, `startIcon`, `endIcon`) takes an `IconName`, drawn through `Icon`, or any React element,
drawn as given, so an app can pass another set. Web hosts size and colour icons with CSS; native hosts wrap the slot in `LucideProvider` with size and colour
together, because a nested provider replaces rather than merges. The native `DesignSystemProvider` mounts a root
`LucideProvider` (`md`, the theme's foreground), so a bare icon draws correctly outside any host.

## Text and Heading

`Text` and `Heading` are thin wrappers over HeroUI Typography (`Typography` on web, `Typography.Paragraph` and
`Typography.Heading` on native). The type scale is the theme's: `@stackra/tokens` restyles HeroUI's own classes, so the
wrappers add no styles.

| Prop          | On      | Does                                                                                                    |
| ------------- | ------- | ------------------------------------------------------------------------------------------------------- |
| `type`        | Text    | `body` (the default), `small` or `caption`: the theme's tokens, HeroUI's `body`, `body-sm`, `body-xs`   |
| `level`       | Heading | 1 to 6, required: the outline level and the web element (`h<level>`); React Native has no levels        |
| `type`        | Heading | `h1` to `h6`, the look; defaults to the level's, so a level-3 heading can be drawn as `h1`              |
| `tone`        | both    | `default`, `muted`, `accent`, `success`, `warning`, `danger`                                            |
| `align`       | both    | `start` (the default), `center`, `end`, `justify` (iOS only on native)                                  |
| `isTruncated` | both    | one line with an ellipsis; assistive technology still reads all of it                                   |
| `lang`        | both    | the language of this text when it differs from the screen's; Arabic text takes the theme's `-ar` styles |

HeroUI's other props pass through (`weight`, `className`, `id`, `render` on web Text, `numberOfLines` on native);
HeroUI's `color` and `truncate` are refused by the type, as they are `tone` and `isTruncated`.

- **Arabic.** The web theme restyles with `:where(:lang(ar))`, so an Arabic page and a single `<Text lang="ar">` both
  get the `-ar` style. On native, Text and Heading add the theme's `type-<token>-ar` class when `lang`, or the
  provider's locale, is Arabic; they read the locale with `useDesignSystem()`, so they sit inside the native
  `DesignSystemProvider`. Other Arabic-script languages are not covered yet.
- **Scanning.** The tone colours (`text-danger`, ...) are utility classes in this package's source, which Tailwind
  (web) and Uniwind (native) do not scan by themselves. Each app adds one `@source` line next to its other
  sources, for example `@source "../../node_modules/@stackra/ui/src";` (relative to the CSS file).
- **Native fonts.** Native draws the theme's sizes in the system font until the native font families are added.

## Buttons

`Button`, `IconButton` and `CloseButton` are thin wrappers over HeroUI's own buttons (`Button` and `CloseButton` on
web, `Button` and `CloseButton` on native). Every HeroUI prop the contract does not name passes through, the native
press feedback (`feedbackVariant`, `animation`, `background`) included; the look is HeroUI's, themed by the tokens.
On the web, `href` (with an optional `target`) draws the button as a link: React Aria's `Link` with the same HeroUI
classes, which navigates through the nearest `RouterProvider`. HeroUI v3's button has no `as`, so `as="a"` is not the
way; a disabled or loading `href` button stays a button.

| Prop                   | Does                                                                                                          | HeroUI v3 (web) | HeroUI Native                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------- |
| `variant`              | `primary` (default), `secondary`, `tertiary`, `outline`, `ghost`, `danger`, `danger-soft`; there is no `tone` | `variant`       | `variant`                           |
| `size`                 | `sm`, `md` (default), `lg`                                                                                    | `size`          | `size`                              |
| `isDisabled`           | refuse presses and show the disabled style                                                                    | `isDisabled`    | `isDisabled`                        |
| `isLoading`            | refuse presses, show a spinner in place of the start icon, keep focus                                         | `isPending`     | `disabled`, `busy` state, `Spinner` |
| `isFullWidth`          | stretch to the container                                                                                      | `fullWidth`     | the `w-full` class                  |
| `startIcon`, `endIcon` | any element on the inline-start or inline-end side                                                            | children        | children                            |
| `label`                | the accessible name when it must differ from the text; required on `IconButton` and `CloseButton`             | `aria-label`    | `accessibilityLabel`                |
| `onPress`              | called on press by pointer, touch or keyboard                                                                 | `onPress`       | `onPress`                           |

An icon-only button is always an `IconButton` (`icon`, required `label`), so it always has a name; `isIconOnly` is
not a `Button` prop. `CloseButton` takes a required `label` too, because HeroUI's web default is the English
"Close" and its native one is none; `icon` replaces HeroUI's close mark. While loading, the web spinner is hidden from
assistive technology so the name stays the label, and React Aria announces the pending state. On native the content
sits in a `LucideProvider`, so a Lucide icon in a slot draws in the label's size and colour.

Directional icons in a button are the caller's choice: `<Icon name="chevron-right" isMirroredInRtl />`.

### The main action

`isMainAction` makes a `Button` its view's one main action (ADR 0520). It draws the core variant, so `variant` may be
left out, and with it the types refuse any other variant: a secondary, quiet or destructive button is never the main
action. There is one per view, and a dialog or a drawer has its own; no type can count that, so it stays a review rule.

- **The keycap.** On the web its `shortcut` (or its `action`'s) sits in an inset keycap at the inline end (the left in
  Arabic), the keys left to right. The keys join the accessible name, so the button below is "Approve A". Pressed,
  the keycap sinks: the theme's `--pressed-shadow` and 1 px of travel, with no travel under reduced motion. Without a
  key, with hints hidden or before a keyboard is seen, it is the flat core button; the key still runs it.
- **The route.** While its work runs (`isLoading`, or the promise `onPress` returns, which keeps the button busy until
  it settles), a 2 px line travels along the bottom edge from the inline start, in place of the spinner. When the
  promise resolves, the route is whole and ends in a check, said as "Done", for the theme's `hold`. A rejection, or
  `isLoading` turning false, ends it without the check: only a resolved promise proves the work was done. Reduced
  motion holds the line still.
- **On a phone** there are no keys to show: the main action is the flat core button, busy while its work runs.

```tsx
<Button isMainAction shortcut="a" onPress={() => api.approve(request.id)}>
  Approve
</Button>
```

## Link and the router

`Link` is a text link: HeroUI v3's `Link` on web, HeroUI Native's `LinkButton` on native (which has no link of its
own, so the native form is the documented adaptation on that free part).

| Prop            | Does                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `href`          | an app path for the router, or an absolute URL (`https:`, `mailto:`, `tel:`)                                                       |
| `onPress`       | called first, then the link follows `href`                                                                                         |
| `isDisabled`    | inert and announced as disabled                                                                                                    |
| `isExternal`    | a new tab (web) or the system browser (native), with the external mark and a spoken hint; never inferred from `href`               |
| `tone`          | `default` (the theme's link colour), `accent`, `success`, `warning`, `danger`                                                      |
| `underline`     | `always` (the default; the stackra link colour equals the text colour, so a link in text needs it) or `hover` for standalone links |
| `label`         | the accessible name of an icon-only link                                                                                           |
| `externalLabel` | what assistive technology hears for an external link                                                                               |

`Link` imports no router. On web, `@stackra/ui/react` re-exports React Aria's `RouterProvider`
(`navigate`, `useHref`): an internal, same-origin, unmodified click is a client navigation, everything else is the
browser's. On native, `@stackra/ui/native` ships its own `RouterProvider` with `navigate(href)` only, which
`@stackra/navigation` binds to React Navigation; without one an app path opens in the system browser. A link inside
running native text belongs to `Text` later.

## Surfaces

`Surface`, `Card` and `Separator` are thin wrappers over HeroUI's own (`Surface`, `Card` and `Separator` on web and on
native). Every HeroUI prop the contract does not name passes through; the look is HeroUI's, themed by the tokens.

| Component    | Prop          | Does                                                                                       | HeroUI v3 (web)                | HeroUI Native                          |
| ------------ | ------------- | ------------------------------------------------------------------------------------------ | ------------------------------ | -------------------------------------- |
| `Surface`    | `variant`     | `default` (the default), `secondary`, `tertiary`, `transparent`: the theme's surface level | `variant`                      | `variant`                              |
| `Card`       | `variant`     | the same four levels; `transparent` drops the background and shadow                        | `variant`                      | `variant`                              |
| `Card`       | parts         | `Card.Header`, `Card.Title`, `Card.Description`, `Card.Content`, `Card.Footer`             | the same, `Card.Root` left out | `Card.Content` is `Card.Body`          |
| `Card.Title` | `level`       | the heading level in the outline, 1 to 6, default 3; the look stays the card title's       | `h<level>` through `render`    | `accessibilityRole="header"`, no level |
| `Separator`  | `orientation` | `horizontal` (the default) or `vertical`                                                   | `orientation`                  | `orientation`                          |
| `Separator`  | `variant`     | the colour level for the surface it sits on: `default`, `secondary`, `tertiary`            | `variant`                      | painted with `useThemeColor`           |

- **Looks differ by runtime, on purpose.** HeroUI's web surface paints colour only (add padding and radius with
  `className`); HeroUI Native's is a padded, rounded, ringed box. A chrome-free native surface is
  `className="p-0 rounded-none shadow-none"` at the call site.
- **A card is a container.** It takes no press; put a link or a button inside. Name it for assistive technology with
  `role="article"` and `aria-labelledby` pointing at its title (web), or `accessibilityLabel` (native). A native footer
  is a column: add `className="flex-row"` for a row of actions.
- **A separator does not read its level from the surface around it**; pass `variant`. On native, HeroUI Native's own
  `thin` and `thick` are gone from the type: `thickness` stays, and `thickness={6}` is its `thick`. A web rule is an
  `hr` or a vertical `role="separator"`; native rules are not announced. For a purely decorative web rule use
  `render={(props) => <hr {...props} aria-hidden="true" />}`.

## Chip and StatusBadge

`Chip` is a compact, non-interactive label: HeroUI's `Chip` on both runtimes. It is display only (no press, no
`isDisabled`, no remove button); use a tag group for selectable or removable tags and a `Button` for an action.
`StatusBadge` has no HeroUI component, so it is the documented adapted form on `Chip`: a neutral chip with a 6 px dot.

| Prop                   | On   | Does                                                                                                    | HeroUI v3 (web) | HeroUI Native                   |
| ---------------------- | ---- | ------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------- |
| `variant`              | Chip | `primary`, `secondary` (the default), `tertiary`, `soft`                                                | `variant`       | `variant` (default `primary`)   |
| `tone`                 | both | `default` (the default), `accent`, `success`, `warning`, `danger`, and the feedback family's `ai` and `loading`; the dot's colour only on StatusBadge | `color`         | `color` (default `accent`)      |
| `size`                 | both | `sm`, `md` (the default), `lg`                                                                          | `size`          | `size`                          |
| `startIcon`, `endIcon` | Chip | any element, drawn in the text's size                                                                   | children        | children, in a `LucideProvider` |
| `indicator`            | StatusBadge | `dot` (the default), or `icon`: the tone's icon in the dot's colour, so the state is never colour alone | —               | —                               |

Both runtimes draw the same chip with no props (`secondary`, `default`, `md`): HeroUI Native's own defaults are
overridden. A string or number child is the label. A status badge reads as its text alone and is never a live region:
a screen that changes a status while the user is watching announces it with a toast. The `ai` and `loading` tones
(STA-3748) have no colour of their own: a chip of theirs is HeroUI's neutral `default` chip with their icon first
(`sparkles`, `hourglass`), and a status badge's dot takes the theme's `--feedback-ai` and `--feedback-loading` marks
(`@stackra/tokens`).

## Badge

`Badge` is a count or dot pinned to a corner of another element, as `<Badge.Anchor>` holding the element and then the
`Badge`. HeroUI v3's `Badge` on web; HeroUI Native has none, so the native form is the documented adaptation on its
`Chip`, drawn at the web badge's sizes and pinned with React Native's logical `start` and `end` sides.

| Prop        | Does                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `children`  | the text, number or icon, already formatted (`99+`); left out, the badge is a dot                             |
| `tone`      | `default` (the default), `accent`, `success`, `warning`, `danger`, `ai`, `loading` (neutral, and their icon in a bare badge's dot) |
| `variant`   | `primary` (the default), `secondary`, `soft`                                                                  |
| `size`      | `sm`, `md` (the default), `lg`                                                                                |
| `placement` | `top-end` (the default), `top-start`, `bottom-end`, `bottom-start`: by reading direction, never by side       |
| `label`     | what assistive technology says; left out, the badge is hidden from it (name the count on the control instead) |

A badge never takes a press: it overlaps its anchor, so presses reach the anchor. It is never a live region.

## Avatar

`Avatar` draws an image, else your `fallback`, else the initials of `name`, else a person icon (Lucide `UserRound`).
HeroUI v3 and HeroUI Native both have one, so each wrapper is thin; `initialsOf(name, locale)` is exported from `.`
for anything else that draws initials (an Arabic-script name gives one letter, because two would join).

| Prop       | Does                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| `name`     | the name its initials come from                                                                        |
| `src`      | the image URL; the fallback shows when it is missing or fails to load                                  |
| `label`    | the accessible name; left out, the avatar is hidden from assistive technology (the name is nearby)     |
| `size`     | `sm`, `md` (the default), `lg`: each runtime keeps HeroUI's pixels (web 32, 40, 48; native 40, 48, 64) |
| `tone`     | `default` (the default, not HeroUI Native's `accent`), `accent`, `success`, `warning`, `danger`        |
| `variant`  | `default` (a neutral disc) or `soft` (the tone's soft colour)                                          |
| `shape`    | `circle` (the default) or `square` for organisations: one `rounded-lg` class                           |
| `fallback` | an element drawn instead of the initials, sized and coloured like them                                 |

While an image loads, web shows the fallback and native shows only the background (HeroUI's own behaviour).

`ViewerStack` shows who else is on a record now (STA-3799), for a record's header or drawer. It draws small avatars
(three by default, `max`), then a "+N" count that a screen reader hears as "N more people", then the counts as text:
"5 viewing · 1 editing". It draws nothing while `viewers` is empty. Each `RecordViewer` is an `AvatarGroupItem` with
`isEditing`. The app keeps the list from its presence service and leaves out the person who is looking. It is the
house `AvatarGroup`, so it fans out on hover (web) or press (native), and it mirrors in right-to-left. A design surface
with live cursors uses `PresenceBar` instead.

## Spinner

`Spinner` is an indeterminate wait at 16, 24 or 32 px on both runtimes (HeroUI web's `xl` is left out). Render it
while something loads and remove it after; there is no `isLoading`.

| Prop    | Does                                                                                                              |
| ------- | ----------------------------------------------------------------------------------------------------------------- |
| `size`  | `sm`, `md` (the default), `lg`                                                                                    |
| `tone`  | `accent` (the default, HeroUI's), `default` (the foreground colour), `muted`, `success`, `warning`, `danger`      |
| `label` | the spoken name, one status (web `status`, native busy `progressbar`); left out, it is hidden from screen readers |

HeroUI web's English "Loading" never reaches a user. Speed is a web `className` animation utility; native has none.

## Skeleton and SkeletonGroup

`Skeleton` is a placeholder whose shape and size are its `className` (`h-4 w-3/4 rounded-md` draws the same bone on both
runtimes). It shows while `isLoading` (default `true`) and renders its `children` once false. Inside a `SkeletonGroup`
it takes the group's `isLoading` and `animationType` unless it sets its own. HeroUI v3 has no group, so the web one is the
documented adapted form: HeroUI's single-shimmer class plus a context, one sweep over every bone.

| Prop            | On                   | Does                                                                                       |
| --------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| `isLoading`     | both                 | the placeholder until false                                                                |
| `animationType` | both                 | `shimmer` (the default), `pulse`, `none` (native's `variant`, which is emphasis elsewhere) |
| `loadingLabel`  | `SkeletonGroup` only | the spoken text of the loading region (web `status`, native one busy progressbar)          |

A lone bone is an empty box and is never read; name the region with the group. On native, HeroUI hands every group
prop but `className` and `style` to each Skeleton, and a Skeleton refuses `onLayout` (HeroUI measures the shimmer with
its own). The web theme stops the sweep and the pulse under reduced motion and sweeps from the inline-start side.

## Overlays, menus, messages and progress

Wave 4 follows the vocabulary of ADR 0312: `isOpen`, `defaultOpen` and `onOpenChange` drive every overlay; `isDismissable`
and `isKeyboardDismissDisabled` govern how it closes; `placement` is a reading-direction side and `align` runs along it;
`tone` and `icon` colour a message, and a tone announces itself (`alert` for warning and danger, `status` for the rest).

- `Modal` and `Drawer` are one root with `Header`, `Title`, `Body`, `Footer` and `Close` parts. On native the Drawer is the
  adapted form on a bottom sheet, and `Modal.Body` does not scroll (give it a `ScrollView`).
- `Modal size="window"` (STA-3811) is a large window centred over the app, for settings and other big pages:
  `clamp(960px, 80vw, 1200px)` by `clamp(640px, 86vh, 860px)`, about 1152 × 774 in a 1440 × 900 viewport, with the
  theme's modal corners and overlay shadow, over the backdrop colour at 45 % with no blur so the app stays in view.
  Below a 1024 px viewport it is a full-screen sheet that rises from the bottom; on native, a full-screen page. The
  dialog carries its shape as `data-window` (`window`, `expanded` or `sheet`). Put `Modal.Expand` (⤢) in the header of
  the pages that need the room: it fills the screen, 12 px clear of the edges, and a second press restores the window.
  It is named, and its tooltip says, "Expand" or "Restore"; the window fills the screen only while one is mounted. Own
  the state with `isExpanded` and `onExpandedChange` to remember it on the device (the package stores nothing), or
  start it with `defaultExpanded`. `onOpenOutside` runs on Mod+Shift+Enter (⇧⌘↵): the app opens the page outside the
  window.

  ```tsx
  <Modal
    size="window"
    isOpen={isOpen}
    onOpenChange={setOpen}
    isExpanded={expanded}
    onExpandedChange={rememberExpanded}
    onOpenOutside={openAsPage}
  >
    <Modal.Header className="flex-row items-center pe-14">
      <Modal.Title className="flex-1">{t("members")}</Modal.Title>
      <Modal.Expand />
      <Modal.Close label={t("close")} />
    </Modal.Header>
    <Modal.Body>{members}</Modal.Body>
  </Modal>
  ```

- `AlertDialog` asks one decision, with focus on cancel and no press-outside dismissal by default. Mount one
  `ConfirmationProvider` inside the `DesignSystemProvider` and call `const confirm = useConfirmation()`;
  `await confirm({ ... })` resolves a boolean. `LeaveConfirmation` is router-free: the app asks it through its `ref`.
  While the confirmed work runs the confirm button is busy and nothing closes the dialog: pass `isLoading`, or return a
  promise from `onConfirm` (it closes when the promise resolves and stays open when it rejects); `false` keeps it open.
- `Menu` takes its trigger as the one child and `sections` of actions; `ActionMenu` is the "more actions" button. The
  default `ellipsis` icon of `ActionMenu` is one of the icons the kit registers itself.
- `Popover` and `Tooltip`: on native the Tooltip is the adapted form that sets the accessibility hint.
- `toast()` needs one mounted `ToastProvider`; `Alert` is the inline message. The four tone icons (`info`,
  `circle-check`, `triangle-alert`, `circle-alert`) are among the icons the kit registers itself, so no app registry
  needs them.
- The feedback family (STA-3748): `Alert`, `toast`, `Chip`, `Badge` and `StatusBadge` take two more tones,
  `FeedbackTone`'s `ai` (an agent's work) and `loading` (work in progress), each with an icon and a word in all seven
  languages (`ui::feedback.*`). Neither has a colour of its own: HeroUI draws them neutral, a message shows the AI icon
  (`sparkles`, in the theme's `--feedback-ai`) or the spinner (in `--feedback-loading`) and names it by its word, and
  both are announced politely, never as an alert. `toast.ai(message)` and `toast.loading(message)` are the shortcuts;
  a loading toast stays until it is closed or replaced. The shared `Tone` of `@stackra/contracts` is unchanged, so
  AlertDialog and every other tone consumer keep their five values. The colours come from the theme's feedback family
  (`@stackra/tokens`, "The surface ladder and the feedback family").
- `ProgressBar` and `ProgressCircle` take a required `label`; no `value` means indeterminate. Native draws both itself with
  `react-native-reanimated` and, for the ring, `react-native-svg`.

## Confirm it's you

`IdentityCheckDialog` (STA-3799) asks the person to prove it is them before a sensitive action. It offers their passkey first
when the app gives `onPasskey`, and a code sent to their email when it gives `onSendCode` and `onVerifyCode`, typed into
an `OtpInput` that checks itself once it is full. A failed passkey, a code that could not be sent and a wrong code each
say so (an alert on web, announced on native). It closes once they are confirmed (`onConfirmed`), or when they give up
(`onCancel`). The ceremony and the code are the app's; the dialog says only what happens. It confirms in place, so
the page and the refused request stay; for a re-authentication through the provider's hosted sign-in, use
`@stackra/identity`'s `StepUpDialog` instead.

Confirm, then retry: `retryAfterStepUp(send, confirm)` (from `.`) sends with an idempotency key. When the server refuses
for a step-up (`step_up_required`, `isStepUpRefusal`), it asks `confirm` and sends again with the same key, so the
action runs once. `useStepUpPrompt()` turns the dialog into that `confirm`:

```tsx
const stepUp = useStepUpPrompt();
const refund = () =>
  retryAfterStepUp((idempotencyKey) => api.refund(order.id, { idempotencyKey }), stepUp.prompt);

<IdentityCheckDialog
  {...stepUp.dialog}
  description="Refund SAR 420 to the card ending 4242."
  onPasskey={signInWithPasskey}
  onSendCode={sendEmailCode}
  onVerifyCode={checkEmailCode}
  codeDestination="s•••@example.com"
/>;
```

## Drawers addressed by the URL

The address bar owns these drawers (web, STA-3051): a link opens the same drawer at the same step, a reload keeps it,
and Back closes it. They are built on the package's `Sheet` (HeroUI's Sheet).

| Part                | What it is                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `RouteDrawer`       | The route binding: the element of a child route; opens on mount, and `onClose` leaves the route after the exit |
| `StackedDrawer`     | A layer over the drawer it is declared in, opened with `useDrawerStack().open(id)`, addressed by `?layer=`      |
| `OverlayDrawer`     | The overlay base, controlled by `isOpen` and `onOpenChange`, for a drawer the page opens itself                 |
| `ResourceDrawer`    | The layout: Back, title, subtitle, chips, actions, width menu, Close; a notice; a toolbar; a body; a foot      |
| `DrawerArea`        | The region the drawers stand over: wrap the main area (the page and a bottom dock) in it                        |
| `DrawerUrlProvider` | Hands the drawers the app's address adapter (`DrawerUrl`: read a parameter, replace some)                       |
| `useDrawerStep`     | The step of a stepped drawer, kept as `?step=2` (the first step has none), written with replace                 |
| `useDrawerLayer`    | The layer the caller sits in: `setDirty`, `requestClose`, `forceClose`, and its `width` with `setWidth`         |

- **Widths.** One scale for every drawer, `DrawerWidth`: `narrow` 400 px, `standard` 640 px (the default), `wide`
  960 px and `full` (the area less its insets). The inner edge, a `Splitter`, resizes a side drawer from 400 to 1280 px:
  a drag that comes within 40 px of 400, 640 or 960 lands on it, the arrows move the edge 8 px and Shift with them steps
  between those, Home goes to 400, End to the widest and a double-click back to the width it opens at. The width menu
  in a `ResourceDrawer`'s head (an icon button named "Drawer width: Standard"; W opens it while the drawer is the top
  layer) lists Narrow, Standard, Wide and Full with the width now checked, and sets the width as the edge does.
  The width is remembered in the browser for each `kind`, `full` too; a width remembered on an old step (560, 760,
  1040) reads as the nearest new one.
- **Layers.** At most three: the drawer and two stacked layers. The third opens as a page (`full`); a fourth is refused
  with a console error. Each layer under the top one is drawn at the top layer's width plus 28 px per layer between,
  the same height, dimmed and inert, and shows a 28 px strip on its exposed edge that names it along the edge ("Back
  to Order"); pressing it closes the layers over it, asking first in one that holds edits. The top layer is capped so
  the strips always show. The keyboard way back is Back, Escape or ⌘[.
- **Head, notice and foot.** The head is 56 px with a 16 px title; put a `RecordPager` first in `headerActions`.
  `notice` takes one `Alert` (a newer version with Reload, an expiry, a read-only record) in a band under the head,
  a polite live region that stays mounted so a later notice is read out. The foot is 56 px.
- **Drawer area.** Wrap the main area in `<DrawerArea>` and the drawers inside stand over it only, 8 px in from its top,
  bottom and inline end, with the scrim on the area alone; the rail, side panels, title bar and status bar stay in view.
  Without one they stand over the window, 8 px from its edges. They stay at HeroUI's overlay level, above a bottom dock
  (`--z-dock`) and every page layer.
- **Form.** From 900 px a side drawer from the inline end (the left in Arabic, where the strips and widths mirror);
  below, a bottom sheet that rests at 60 % unless it holds a form (`isForm`); below 640 px a form fills the screen.
  `preview` puts a live preview beside the drawer, with no scrim, from 1024 px. A bottom sheet has no width menu,
  resize edge or strips.
- **One scrim.** The page colour at 55 % over a 6 px blur on the bottom layer only, solid under reduced transparency
  (the system's or the app's setting).
- **Keys.** Escape closes the top layer (an open picker first) and asks inside the drawer when it holds edits; ⌘↵
  presses the `ResourceDrawer`'s primary action; ⌘[ closes the top layer; focus goes back to what opened the drawer.
- **Transition gate.** A drawer holds `OVERLAY_GATE` while it moves; a stacked layer, the next route's drawer or the
  discard question opens only once it is idle. App code that opens its own dialog after a drawer closes awaits
  `OVERLAY_GATE.whenIdle()`.

`@stackra/ui` imports no router. With React Router, the adapter is a few lines; put the provider once, inside the
router:

```tsx
import { DrawerUrlProvider, type DrawerUrl } from "@stackra/ui/react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";

function useRouterDrawerUrl(): DrawerUrl {
  const [params, setParams] = useSearchParams();
  return useMemo<DrawerUrl>(
    () => ({
      get: (name) => params.get(name),
      replace: (changes) =>
        void setParams(
          (current) => {
            const next = new URLSearchParams(current);
            for (const [name, value] of Object.entries(changes))
              if (value === null) next.delete(name);
              else next.set(name, value);
            return next;
          },
          { replace: true },
        ),
    }),
    [params, setParams],
  );
}

// The drawer is the element of a child route; closing it goes back to the list, replacing the entry.
<Route
  path="invoices/:id"
  element={
    <RouteDrawer kind="invoice" width="standard" onClose={() => navigate("..", { replace: true })}>
      <InvoiceDrawer />
    </RouteDrawer>
  }
/>;
```

A page with no router passes `useHistoryDrawerUrl()`, the adapter over the browser's History API.

`Drawer` (web and native, on HeroUI's Drawer) takes the same `width` scale, `standard` by default; on a phone the
native drawer is a bottom sheet, and on a tablet a side panel of that width. A drawer that should have an address moves
to `RouteDrawer` or `StackedDrawer` with the same `width`; its parts become `ResourceDrawer`'s props.

**Migrating from `size` (deprecated for one minor release).** Both `size` props still work and draw at the nearest step;
move to `width` before the next minor release, which removes them:

| Old `size`                         | Pixels | `width`    | Pixels |
| ---------------------------------- | ------ | ---------- | ------ |
| `Drawer` `sm`                      | 400    | `narrow`   | 400    |
| `Drawer` `md` (the old default)    | 560    | `standard` | 640    |
| `Drawer` `lg`                      | 720    | `standard` | 640    |
| URL drawer `narrow` (old default)  | 560    | `standard` | 640    |
| URL drawer `standard`              | 760    | `standard` | 640    |
| URL drawer `wide`                  | 1040   | `wide`     | 960    |
| `full`, either drawer              | full   | `full`     | full   |

The URL drawers' old names match the new ones but not their pixels: a URL drawer that passed `size="narrow"` asks for
`width="standard"` to keep the nearest width, or `width="narrow"` for the new 400 px. `DrawerSize`, `RouteDrawerSize`
and `useDrawerLayer().size` are deprecated with them; read `useDrawerLayer().width`.

## Bottom dock

`BottomDock` (web, STA-3811) is a panel along the bottom of a desktop app's main area, 220 px tall by default: a 36 px
head of tabs, then the app's own actions, over the selected tab's panel, which scrolls inside. Drawers open above it.

```tsx
<BottomDock
  tabs={[
    { id: "events", label: t("events") },
    { id: "problems", label: t("problems"), count: problems.length },
  ]}
  renderPanel={(id) => (id === "problems" ? <ProblemList /> : <EventList />)}
  actions={<IconButton size="sm" variant="ghost" icon="trash" label={t("clear")} onPress={clear} />}
  onClose={() => setDockShown(false)}
/>
```

- **The tabs are the app's.** Each has a stable `id`, its words and an optional `count`, drawn only above zero and read
  in the tab's name ("Problems, 3 items"). The dock asks `renderPanel(id)` for the selected tab only, so a tab the app
  moves to another place keeps its id and its content. Own the selection with `selectedId` and `onSelectionChange`,
  or start it with `defaultSelectedId`; when the selected tab leaves the list, the first tab takes its place.
- **A tab's menu.** `tabMenu(id)` gives a tab the app's own menu (`MenuSection`s, such as "Move to" the other places
  that hold tabs, a split or a close), opened by a right-click on the tab or Shift+F10 on the focused one;
  `onTabAction(id, action)` reports the choice. Moving the tab is the app's: take it out of `tabs` and hand it, with
  its id, to the other place. A tab whose menu is empty keeps the browser's own menu.
- **Height.** The top edge is a `Splitter`, from 120 to 480 px (`minSize`, `maxSize`; 60 % of the main area is a
  good `maxSize` too). A drag lands on 120, 220 or 360 when it comes within 8 px; Up and Down move the edge 8 px,
  Shift with them goes to the next step, Home and End to the ends, and a double-click goes back to `defaultSize`.
  `size` and `onSizeChange` let the app own and remember the height.
- **Collapse and close.** The collapse button folds the dock to its head and back (`isCollapsed`, `defaultCollapsed`,
  `onCollapsedChange`). `onClose` adds a close button at the end of the head; showing and hiding the dock (a View menu
  entry, a key) is the app's.
- **Web only.** A phone has no dock: show the same tabs one at a time, in a sheet or a screen of their own with a
  switcher. Right-to-left mirrors the head; the edge moves up and down, so it never mirrors.

## Splitter

`Splitter` (web, STA-3811) is the one resize handle for every edge between two zones: a focusable window splitter
(`role="separator"` with `aria-orientation`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a name, "Resize"
unless `label` says more). The caller owns the size and places the strip on its box's edge.

```tsx
<Splitter
  value={width}
  minValue={200}
  maxValue={480}
  defaultValue={280}
  steps={[200, 280, 360, 480]}
  label={t("resize_places")}
  onChange={setWidth}
  aria-controls={placesId}
  className="end-0"
/>
```

- **Pointer.** A drag moves the edge with the pointer and lands on a step it comes within 8 px of (`snapDistance`). A
  double-click goes back to `defaultValue`; `onResetSize` stands in for a default that is not a size (a full drawer).
- **Keys.** The arrows move the edge 8 px (`step`), Shift with them goes to the next stop (the smallest size, the
  `steps` inside the range, the largest), and Home and End go to the ends. With `onCollapse`, Enter or a drag past half
  the smallest size collapses the box.
- **Both axes, both directions.** `orientation="vertical"` (the default) sits between boxes side by side and follows
  the reading direction, so right-to-left mirrors the drag and the arrows; `horizontal` sits between stacked boxes and
  moves up and down. `edge` is the box's edge it sits on: `end` (the default) when the box comes first, `start` when
  it comes after, as a side panel at the end or a dock along the bottom.
- **Look.** A 6 px grip whose line is clear at rest, where the zones' own 1 px border shows, and 3 px in the accent
  while pointed at or the focus colour while focused. `resizing` names the box that stops easing during a drag;
  `isDisabled` takes the strip out of the tab order and the accessibility tree while the box can't be resized.
- **Every handle is one.** `Sidebar.Rail`, `SidePanel.Handle`, `SplitView`, `Drawer`, the drawers addressed by the URL
  and `BottomDock` draw it, each with its steps: the sidebar 200, 280, 360 and 480; the side panel 300, 380, 480 and
  600; a split view's first pane 360, 440 and 560; the dock 120, 220 and 360; the drawers 400, 640 and 960 (from 40 px
  away for those addressed by the URL). Their arrow keys move 8 px (16 before), and each double-click resets the edge.
- **Two groups side by side.** Between two groups that keep at least 320 px each, pass `minValue={320}`,
  `maxValue={room - 320}`, the halfway point as `steps` and as `defaultValue`, so a drag snaps to halves and a
  double-click splits them evenly again.
- **Web only.** On a phone one zone shows at a time, with a switcher, so there is no splitter.

## Confirm by cost

Ask by what a mistake would cost, not by how the button looks. An action declares its cost once and the cost picks
how the person confirms it, the same on web and native; a screen never picks a confirmation by hand. `CostButton`
applies the rule to a button; `confirmationOf(cost, { place })` is the rule itself, for a menu item, a command or a
key that hosts an action.

| Cost (`ActionCost`) | Pick it when                                                                | The person confirms with                                                         |
| ------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `free`              | nothing is lost: copy a link, open, filter, export a copy                   | nothing: it runs at once                                                         |
| `reversible`        | it can be put back: archive, mark as read, move, hide                       | nothing first; a toast offers Undo once it has run (`undo`)                      |
| `unsaved`           | only the person's own unsaved work is lost, quick to redo: discard edits    | `PressAgainButton`, a second press within 4 s; inside an overlay, `InlineConfirm` |
| `people`            | it reaches other people: send, invite, publish, notify                      | `AlertDialog` whose words name who is reached (`confirm`)                        |
| `money`             | it moves money: charge, refund, pay out, change a price                     | `AlertDialog` whose words name the amount and to whom (`confirm`)                |
| `irreversible`      | it cannot be undone: delete for good, purge, revoke with no way back        | `HoldConfirmDialog`: type the name (`confirm.name`), then press and hold         |

If you cannot say what a mistake costs, it is not cheap: pick the dearer cost. Where the action runs from only changes
`unsaved` (`ConfirmationPlace`): a menu item or a command has no button left to press again, so it asks in a dialog, and an
overlay's own dismissal (Escape, the backdrop, back) asks inside the overlay. Every confirmation shows its busy state
while the work runs: `onAction` may return a promise, and the button, or the dialog that asked, stays busy until it
settles; a rejection leaves a dialog open, and is the app's to report.

```tsx
import { CostButton } from "@stackra/ui/react"; // or "@stackra/ui/native": the same props

<CostButton cost="free" onAction={copyLink}>Copy link</CostButton>

<CostButton
  cost="reversible"
  onAction={() => archive(order.id)}
  undo={{ message: "Order archived", onUndo: () => restore(order.id) }}
>
  Archive
</CostButton>

<CostButton cost="unsaved" armedLabel="Press again to discard" onAction={form.reset}>
  Discard
</CostButton>

<CostButton
  cost="people"
  confirm={{ title: "Send the invoice to 12 people?", description: "Each of them gets an email now." }}
  onAction={sendInvoice}
>
  Send invoice
</CostButton>

<CostButton
  cost="money"
  confirm={{ title: "Refund SAR 420?", description: "The money goes back to the customer's card." }}
  onAction={refund}
>
  Refund
</CostButton>

<CostButton
  cost="irreversible"
  confirm={{ title: "Delete the project Acme?", description: "Its orders are deleted for good.", name: "Acme" }}
  onAction={deleteProject}
>
  Delete project
</CostButton>
```

The type asks for what a cost needs and refuses what it would ignore: `undo` for `reversible`, the dialog's words for
`people`, `money` and `irreversible`, and the name for `irreversible`.

- **A reason for the audit log.** A change others will audit asks why first: add `reason` (a `ReasonRule`: the label,
  the hint, `isRequired`, which is true by default, and `minLength`) and the reason reaches `onAction`, trimmed, for the
  app to record with the change. A required reason cannot be empty. The question is a `ReasonDialog` (inside the hold
  dialog for `irreversible`); its title defaults to the verb as a question. `ReasonDialog` is also its own component,
  with `name` to ask for the name as well (STA-3360):

  ```tsx
  <ReasonDialog
    isOpen={isOpen}
    onOpenChange={setOpen}
    title="Suspend this member?"
    description="They cannot sign in until the suspension is lifted."
    confirmLabel="Suspend member"
    onConfirm={(reason) => suspend(member.id, { reason })}
  />
  ```

- **Unsaved work in an overlay.** `useUnsavedGuard` is the overlay's `onOpenChange`: a clean overlay closes, a dirty
  one asks inside itself through `InlineConfirm`, rendered as the overlay's last child.

  ```tsx
  const guard = useUnsavedGuard({ isDirty, onOpenChange: setOpen, onDiscard: form.reset });

  <Drawer isOpen={isOpen} onOpenChange={guard.onOpenChange}>
    …
    <InlineConfirm {...guard.inlineConfirm} title="Discard your changes?" confirmLabel="Discard" />
  </Drawer>;
  ```

- **Step-up.** `isStepUpRequired` asks the person to prove who they are again, once they have confirmed and before the
  work runs, through the product's own sign-in handed to one `StepUpProvider` (`onStepUp` resolves true when they did).
  Stackra supplies the hook point only. Without a provider the button throws, so the action never runs unasked.

  ```tsx
  <StepUpProvider onStepUp={() => auth.reauthenticate()}>…</StepUpProvider>
  ```

- **Keyboard and screen reader.** A press-again button says what the second press does, in its label and a polite
  status, and Escape or leaving it disarms it. The hold is held with a pointer, Space or Enter on web, and a screen
  reader's double-tap and hold on native; a line under the name field says what to do next. An inline confirm keeps
  Tab on its buttons and Escape (or the Android back button) on itself. The words are the catalogue's
  (`ui::confirm.*`, `ui::press_again_button.*`, `ui::hold_confirm_dialog.*`, `ui::reason_dialog.*`) in all seven
  languages, unless the caller passes its own.

## Charts

Stackra draws its own charts (STA-1371): Recharts on web, Victory Native and Skia on native, one contract in
`src/contracts` (`ChartContractProps` and its per-chart extensions). HeroUI Pro's charts are not used.

```tsx
<BarChart
  data={[{ month: "2026-01-01", desktop: 186, mobile: 80 }]}
  series={[
    { key: "desktop", label: t(K.desktop) },
    { key: "mobile", label: t(K.mobile), color: "chart-2" },
  ]}
  xKey="month"
  xFormat={{ month: "short" }}
  valueFormat={{ notation: "compact" }}
  label={t(K.visitors)}
/>
```

- `AreaChart`, `BarChart` (`orientation` vertical or horizontal; grouped, or `stacked`), `LineChart`, `PieChart`,
  `DonutChart` (the total and `centerLabel` in the hole), `RadarChart`, `RadialBarChart` and `Sparkline`; on web also
  `ChartTooltip` and `ChartLegend`, which every chart draws itself and which serve a chart composed from Recharts.
- A series is `{ key, label, color? }`; `color` is a theme colour name (`chart-1` to `chart-5`, `accent`, `success`,
  `warning`, `danger`), `chart-<n>` by position when left out. Colours are read from the theme's own custom properties
  (`var(--chart-<n>)` as SVG attributes on web, `--color-chart-<n>` through Uniwind on native), so brands, dark mode and
  the theme studio repaint a chart. The web writes no `<style>` tag and no `dangerouslySetInnerHTML`, so a strict
  `style-src` needs no allowance for the charts themselves (Recharts still sizes its wrapper through the DOM style API).
- Values and categories are written in the provider's locale and numerals (`xFormat` makes a category a date, read in
  UTC); `valueFormat` takes `Intl.NumberFormatOptions`.
- The category axis runs in the reading direction and the value axis sits on its start; pies, radars and rings are not
  mirrored. Animation stops under reduced motion.
- `label` is required: the plot is an image of that name, focusable on web (arrow keys move the tooltip), and its
  numbers are also a captioned data table (web) or the spoken value (native). A sparkline speaks its values after its
  label.
- `recharts` (web) and `victory-native` with `@shopify/react-native-skia` (native) are optional peers: an app that draws
  a chart installs them. The native entry loads without them: its charts, maps and chart export reach them through
  `loadSkia()` and `loadVictoryNative()`, lazy `require`s the build keeps for Metro, and draw nothing where they are
  missing (STA-1791). Without them a chart (a `Sparkline`, a `Stat` with a `sparkline`, any chart of the kit) still
  renders its accessible name and spoken value, and its view-drawn parts take their colours from a CSS parser in place
  of Skia's; it never reads a value the missing-peer stand-in returns (STA-3589).

## Data primitives

Wave 5 follows the vocabulary of ADR 0313: `items` (each with a string `id`), `selectionMode` with `selectedKeys` and
`onSelectionChange` as lists of ids (never a `Set`, never `"all"`), `emptyState`, `isLoading` and `loadingLabel`, a
`SortDescriptor` (a column `id` and a direction) with `onSortChange`, and `onLoadMore` where the end of a list is reached.
A `Table` never sorts the rows it is given: the server does.

- `Table` takes a required `label`. On web it is HeroUI's table; on native it is the adapted form, a list of cards with a
  sort chooser in its header and no select-all, and `variant`, `isStickyHeader` and `maxHeight` read as nothing.
- `List` and `ListItem` are a plain list of rows, or a list box when a selection mode is given (a row then selects or acts,
  never both). `endContent` and `hasChevron` finish a row.
- `PropertyList` is the adapted form on both runtimes (HeroUI has none). A row is copyable only with a `copyLabel`. Native
  has no clipboard in the free dependencies, so the app writes it in `onCopy`.
- `Tabs` and `Accordion` select and expand by ids. Native Tabs read as horizontal, and the web tab list's two overflow
  buttons carry HeroUI's fixed English labels.
- `EditorTabs` (web only, STA-3811) is the closable document strip over a workbench: 36 px tabs with an icon, a label
  up to 260 px and an unsaved dot that is also spoken ("unsaved changes"), each with a 24 px "Close <label>" button,
  then "+" (`onAdd`) and the app's `actions`, over the selected tab's panel (`children`; `emptyState` while none is
  open). The app owns `items` and the selection (`selectedKeys`, a list of one id as in `Tabs`, or uncontrolled).
  `onClose(id)` comes from the button, Delete or Backspace, the middle button and the tab's menu, and
  `selectionAfterClose` (from `.`) picks the neighbour. Alt (Option) with Left or Right, the menu's Move left and Move
  right, and a pointer drag call `onReorder(ids)`. The strip scrolls sideways, with an "All tabs" menu while it
  overflows. On a phone the app shows one zone at a time with a switcher instead.
- `TabHosts` names the places tabs move between (`hosts`, each an `id` and a `label`) for the strips under it that name
  their `host`. A tab's menu (right-click, Shift+F10) offers "Move to" each other host, and a tab dragged onto another
  host's strip lands where it is dropped; both report `onMove({ tabId, from, to, index })`, and `moveTab` (from `.`)
  applies the move to the app's record of tab ids per host. Dragging is React Aria's `useDrag` and `useDrop`, because its
  tab list takes no drag and drop hooks; a drag has no keyboard start (Enter and a screen reader's click select the
  tab), so the keyboard moves tabs with Alt and the arrows, or with the menu.
- `CursorPagination` is `onNext` and `onPrevious` buttons, or one load-more button; it never says a total. `Breadcrumbs`
  are HeroUI's on web and a text trail on native.
- `EmptyState`, `ErrorState` and `PageSkeleton` are adapted forms on free parts and carry no copy: `title` and
  `loadingLabel` are required. `ErrorState` is a live region, with an optional `retry`; given an `error` and no `title`
  it reads the one error list (below) instead.

Wave 6 adds the shell (ADR 0317), router-free: links go through the nearest `RouterProvider`, and the router UI
(`RouteOverlay`, `RouteLeaveConfirmation`) lives in `@stackra/navigation`.

- `AppShell` takes `sidebar`, `header` and the page as children; on web (with its `skipLabel`) it is a skip link, the sidebar column
  and one `main`, and below `collapseBelow` the sidebar moves into a `Drawer` the app opens. On native it is the adapted
  form: the header, the page and the sidebar in a bottom sheet.
- `Sidebar` stacks `startContent`, a `NavigationList` and `endContent`; on web it collapses to an icon rail. `NavigationList`
  is a named `nav` (web) or a list of rows (native) that marks the current place; a badge of `0` or `""` is not drawn.
- `AppHeader` and `PageHeader` take their parts as nodes; `PageHeader.actions` is ordered: the first is primary, the next
  two secondary and the rest go in an `ActionMenu`. `Section` uses the same rule.
- `StatusBar` (web, STA-3811) is the 26 px bar along the bottom of a desktop app's frame: a `footer` landmark named
  "Status" (`label`) holding a toolbar of 22 px items in `startContent` and `endContent`. It is a standalone part for
  now: `AppShell` has no slot for it yet (a follow-up adds one beside the rail and the bottom dock), so the app places
  it as the last row of its frame, outside `main`. `StatusBar.Item` is plain words and `StatusBar.Button` opens what it
  reports (`onPress`, or `href`). Either takes an `icon`, a dot (`hasDot`) and a feedback-family `tone`, drawn in the
  theme's roles and said in words ("Error: Sync failing"), and `isLive` reads its changes out politely. Tab reaches the
  bar once and the arrow keys move between its buttons; the words truncate and the bar never wraps. A phone has no
  status bar: a count goes on a `TabBar` badge or in the `NavigationHeader`, a sync state in a `SystemBanner` or a
  toast, and the full list on its own screen or `Sheet`.
- `SingleColumnLayout` and `TwoColumnLayout` stack Sections; `TwoColumnLayout` places its `aside` at the logical end
  from `collapseBelow` up, and native stacks it under the main column.
- `Screen` and `NavigationHeader` are the adapted forms for a screen outside the shell. `TabBar` exists on both
  runtimes: on the web it lists the first five items below `md`, a floating pill by default (`variant="docked"` keeps
  the full-width bar), and a fixed bar renders a hidden block of its height so a page that scrolls the document ends
  above it.
- A page that scrolls inside its own container (for example `AppShell isEmbedded`) pads its end itself, and an app sets
  `scroll-padding-block-end` on its scroller to the same height so a focused link is never hidden under the bar (WCAG
  2.2 SC 2.4.11). For `env(safe-area-inset-bottom)` to apply, the page's viewport meta needs `viewport-fit=cover`.

The kit now also registers the `chevron-left`, `chevron-right` and (native) `check` icons itself.

Wave 7 adds the resource index (ADR 0318), on the web for now; the native forms follow.

- (Superseded 2026-10-31 by ADR 0505: the `ResourceQuery` props are gone.) The data family is nine components on the
  `useCollection` engine: `Table`, `DataTable`, `DataGrid`, `List`, `DataView`, `ColumnEditor`, `FilterBar`,
  `FilterPanel` and `SavedViews` (`variant` `menu`, `tabs` or `chips`). One `CollectionColumn` declares a column for
  the table, the grid, inline edit and the filters; one `CollectionFilter` is the filter of FilterBar, FilterPanel and
  DataView; `DataTable` and `DataGrid` take `collection`, or the shorthand `items` and `columns`.
- `DataTable` is the `Table` with a `filterBar` slot above the rows, a row menu of `rowActions`, the filtered-empty and
  empty states, and a `BulkActionBar` from `bulkActions` while rows are selected. An action is a `ResourceAction`: its
  `onPress` may return a promise, during which it shows busy and refuses a second press.
- A list remembers and shares how it is set (STA-3146). The app says who is using it and how to reach the address bar
  once, with `CollectionAdaptersProvider`: `scope` is the person in their organisation as one opaque string (for
  example `` `${user.id}.${organisation.id}` ``; left out, nothing is remembered), `storage` any synchronous
  `getItem`/`setItem` store (the browser's local storage by default) and `address` a `CollectionAddress` over the
  app's router (`read`, `write(query, { replace })`, optional `subscribe`; the browser's own history by default). On
  `DataTable`:
  - `pageSizeKey="people"` offers 10, 20, 50 and 100 rows per page (20 to start) and keeps each person's choice for
    their organisation; the table's own engine then pages its rows.
  - `hasUrlState` keeps the search, filters, sort and page in the address, as
    `?q=ada&f.status=paid&sort=name.asc&page=2` (quick filters as `f.<column>`, any other rule tree whole as `filter`),
    so a filtered list can be shared as a link and Back undoes a filter. Typing replaces the history entry; any other
    change adds one. The first such table on a page owns the address; others keep their state in memory. The app's
    own keys are kept.
  - `onRowOrderChange(ids)` hears the ids of every row shown, across the pages, in the order of the visible sort,
    filters and grouping (the engine's new `matchedRows`), so a record pager can step through them.
  - Above 50 drawn rows the table draws only the rows in view (`VIRTUALIZE_ABOVE`); `isVirtualized` forces it on or
    off.
  The same behaviour is open to any list on the engine: `usePageSizeMemory`, `useCollectionAddress` and
  `useRowOrderChange`, with `collectionAddressOf` and `collectionAddressWith` from `@stackra/ui` for the format and
  `createMemoryCollectionAddress` for tests.
- `FilterBar` draws the search field, an add-filter menu (one filter per filterable column, the editor from its
  `type`), one removable chip per applied filter, "Advanced" for the whole and/or tree, and clear-all.
- `EntityPicker` picks one record or several (as tags) from the pages `loadOptions(search, cursor)` answers; it waits
  for a pause in typing, drops a stale answer, loads the next page at the end of the list and can offer a create-new
  row.
- `NumberField` holds `number | null` and formats with `formatOptions`; `DateField` and `DatePicker` hold an
  `@internationalized/date` `CalendarDate | null`, which is now a required peer.

## Rail, side panel and adaptive asides

The Sidebar has three layouts and three fold states, and the side panel at the end edge folds to a strip (STA-3811). The
app keeps the person's choices and passes them in; neither part folds itself to make room.

- `layout` arranges a Sidebar drawn from `items` (`SidebarLayout`): `grouped`, the default, is one column with the places
  under their headings and the open place's pages under it; `two-level` is a `NavigationRail` of the places beside a
  column of the open place's pages, with the user menu at the rail's foot; `workspace` is grouped with `todayCard` on top.
  `variant` stays the look (flush, floating, inset).
- `state` with `onStateChange`, or `defaultState`, folds it (`SidebarFoldState`): `open`; `folded`, the same 52 px strip of
  the places, in the same order, in every layout; or `hidden`, out of the page, peeking over it while the pointer rests on
  its edge. Cmd/Ctrl+B and `Sidebar.Trigger` fold an open sidebar to the state it last folded to. Without `state`,
  `isCollapsed` and `collapsible` work as before; the folded rail is now 52 px wide.
- `density="compact"` draws 30 px rows, and `Sidebar.MenuItem` takes a `code` (a mono chip that reads left to right), a
  `status` (the tone's shape, never colour alone, and a spoken word) and `meta` (quiet text at the end). `isPinned`,
  `defaultPinned` and `onPinnedChange` keep the person's pin (`useSidebar().setPinned`, `data-pinned`).
- A double click on a resizable `Sidebar.Rail` goes back to `defaultWidth`, so a press alone no longer folds an open
  resizable sidebar. The side panel's sizes are `defaultWidth={280} minWidth={200} maxWidth={480}`.
- `NavigationRail` is the strip on its own: a 52 px `nav` of 40 px icon links, each with its count, a tooltip with its
  keys, and a bar on the start edge with `aria-current` for the current place; a logo tile in `startContent` and the
  avatar button in `endContent`. A composed Sidebar takes one as `rail`.
- `SidePanel` folds to a 40 px strip of its tabs with `state="strip"`: put a `SidePanel.Strip` with a
  `SidePanel.StripItem` per tab after `SidePanel.Panel`; a press opens the panel at that tab.
- `adaptiveAsidesOf` (from `.`) is the layout policy: the top drawer first, then the main area (720 px at least), then the
  right panel (to its strip), then the side panel. Any drawer folds the side panel under 1680 px and a wide or full one
  folds both; a pinned aside never folds. It names what it folded, so the app shows the `FoldNote` ("Folded to make
  room", with Keep open) for four seconds.
- Web only: on a phone there is no rail and nothing folds. The places are the native `TabBar`, the sections the native
  `Sidebar` in AppShell's sheet, and the side panel the native `SidePanel` drawer, where `strip` is closed.

```tsx
const room = adaptiveAsidesOf({ windowWidth, drawer, isSidePanelOpen: fold === "open", isSidePanelPinned: pinned });

<SidebarProvider
  layout={layoutChoice}
  state={fold === "open" && room.sidePanel === "folded" ? "folded" : fold}
  onStateChange={setFold}
  isPinned={pinned}
  onPinnedChange={setPinned}
  isResizable
  defaultWidth={280}
  minWidth={200}
  maxWidth={480}
  density="compact"
>
  <Sidebar items={places} startContent={<Switcher />} endContent={<AccountMenu />} todayCard={<TodayCard />} />
  <Sidebar.Inset>{page}</Sidebar.Inset>
</SidebarProvider>;
<FoldNote isShown={room.foldedToMakeRoom.includes("side-panel")} onKeepOpen={() => setPinned(true)} />;
```

## Record pager and the last step

`RecordPager` (web and native, STA-3747) lets a person move through a list without going back to it. A list publishes
the order it shows right now, every page of it after search, filters and sort, under a key; a record drawer opened from
it reads that order back.

- A list publishes with `usePublishListOrder(key, ids)` while it is on screen. A component that reports its order
  through a callback (a table's `onRowOrderChange`) takes `useListOrderPublisher(key)`, a stable function. The order is
  withdrawn when the list leaves the screen.
- `<RecordPager list={key} recordId={id} onMove={show} />` goes in `Drawer.Header`, which places it at the row's end.
  It shows "5 of 7" with previous and next buttons, and K and J do the same on the web (the standard `record.previous`
  and `record.next` bindings of `@stackra/shortcuts`, named in the buttons' tooltips). It draws nothing while the list's
  current view does not hold the record.
- The router is the app's: `onMove` gets the next id, and `swapPathId(pathname, from, to)` (from `.`) builds the same
  route for it. Moving with `isDirty` asks first: the caller's `confirmLeave`, else the nearest `ConfirmationProvider`;
  with neither, a dirty record does not move.
- In an edit drawer, `<RecordSaveActions list recordId onMove onSave />` in `Drawer.Footer` makes "Save and next" the
  primary action while there is a next record, and keeps Save beside it. An `onSave` that answers `false` stays.
- `useRecordPager(options)` gives the same state (place, neighbours, `move`, `saveAndNext`) for a custom layout.

```tsx
const ids = useMemo(() => visible.map((row) => row.id), [visible]);
usePublishListOrder("people", ids);

<Drawer.Header>
  <Drawer.Title>{person.name}</Drawer.Title>
  <RecordPager list="people" recordId={person.id} onMove={(next) => navigate(swapPathId(path, person.id, next))} />
  <Drawer.Close label="Close" />
</Drawer.Header>;
```

`SuccessState` (web and native) is the last step of every drawer and wizard: an outcome icon with its word and a heading
that says what was done, the `counts` (created, updated, skipped, failed) as a `KpiGroup`, each of the `failures` with
its reason, what happens `next`, `links` to the new records, then the step's own follow-ups. When nothing failed and
there is an `onFinish`, it closes the step after `closeAfterSeconds` (10 by default; 0 keeps it open). The countdown is
text beside a Keep open button, heard once through a polite live region, held while the tab or app is hidden, and stopped
for good by any press or key in the step. A step with a failure never closes itself.

## One error list

A failure reads the same wherever it shows. One classifier, `failureOf(error, { codes })`, sorts any caught value into
a `FailureKind` with its one `FailureStep`, and the catalogue words each kind once (`ui::failure.*`, in all seven
languages), so no screen words its own errors. It reads a refusal or an ADR 0140 envelope (`code`, then `category`), an
HTTP error (`status`), a transport or `fetch` network failure, and anything else as `server`; it never reads a message
to decide. The app's own codes (`codes: { order_not_payable: "conflict" }`) win over the built-in table.

| Kind (`FailureKind`) | Says                                    | Next step (`FailureStep`) | From                                              |
| -------------------- | --------------------------------------- | ------------------------- | ------------------------------------------------- |
| `validation`         | Check what you entered                  | none                      | `validation`, `precondition_failed`; 400, 412, 422 |
| `permission`         | You do not have access                  | none                      | `forbidden`; 403                                  |
| `entitlement`        | Not included in your plan               | `settings`                | `entitlement_required`; 402                       |
| `expired`            | Your session has ended                  | `sign-in`                 | `unauthenticated`; 401                            |
| `not-found`          | This could not be found                 | none                      | `not_found`; 404, 410                             |
| `conflict`           | This changed while you were working     | `reload`                  | `conflict`; 409                                   |
| `rate-limited`       | Too many tries                          | `retry`                   | `rate_limited`; 429                               |
| `network`            | Cannot reach the server                 | `retry`                   | a `fetch` that got no answer, a transport timeout |
| `unavailable`        | Not available right now                 | `retry`                   | `unavailable`; 502, 503, 504                      |
| `integration`        | A connected service failed              | `settings`                | `integration_failed`; 424                         |
| `server`             | Something went wrong on our side        | `retry`                   | `internal`, an unknown code, anything else        |

Three places read it, with the same words and the same next step. The step is drawn only when the app says what it
does (`onStep`), since only the app knows its sign-in and its settings; a kind with nothing to do shows no step.

```tsx
import type { FailureStep } from "@stackra/ui/contracts";
import { ErrorState, InlineError, toast } from "@stackra/ui/react"; // or "@stackra/ui/native"

const onStep = (step: FailureStep) => (step === "sign-in" ? signIn() : refetch());

toast.failure(error, { onStep }); // a toast in the danger tone
<InlineError error={error} onStep={onStep} />; // inline, over a form or a section
<ErrorState error={error} onStep={onStep} />; // the page or screen
```

`ErrorState` also shows the reference support finds the failure by, under the message with a copy button: the
envelope's `correlationId` (or a request or trace id) by default, or the app's own `reference` (STA-3360). A caller's
own `title` and `description` still win over the catalogue's. `useFailure(error)` hands any other part the failure
and its words in the reader's language, and `failureOf` keeps the field errors of a refusal for a form's fields.

## Schema forms

`./form` is the form engine both renderers build on (ADR 0055, ADR 0165 decision 2): react-hook-form validated by the
zod schema gen registers for a shape class, opened with the schema's defaults under the caller's. An app imports the
adapter from its renderer entry.

| Symbol                                                               | Entry                 | Does                                                                                                                             |
| -------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `useSchemaForm(Schema, options)`                                     | `./react`, `./native` | the form; `options` are `defaultValues` and `serverErrors` (a refusal's field errors, shown until the field changes)             |
| `form.field(name)`                                                   | both                  | the binding to spread onto `TextField`, `TextAreaField`, `CheckboxField`, `Select` and the like                                  |
| `form.handleSubmit(fn)`                                              | both                  | validates, then resolves with what `fn` returned, or `undefined` when a field failed                                             |
| `form.handleNativeSubmit()`                                          | `./react`             | the `onSubmit` of a form posted without JavaScript: a valid form posts, an invalid one stays with its errors                     |
| `Form form={form}`                                                   | both                  | provides the form to `Field.*`; on web, `submit={useSubmit()}` posts the validated values                                        |
| `Field.Text`, `Field.Number`                                         | both                  | a field bound by `name`; the caller's props win over the binding                                                                 |
| `Field.Select`, `Field.Switch`, `Field.RadioGroup`, `Field.ComboBox` | `./react`             | the same for a choice; `Field.Select` takes `options` (`{ value, label }`), `Field.ComboBox` any `items`, `itemKey`, `itemLabel` |
| `SchemaForm<T>`                                                      | `./native`            | the type a screen's hook returns for `Form form={...}`                                                                           |

`CheckboxField` is a `Checkbox` labelled by its children; `TextAreaField` is the `TextArea` a binding is spread onto.

On web, `Form` validates through ARIA (`validationBehavior="aria"`) by default, with or without `form`; HeroUI's default
is `native`. Under `aria` a `Form` without `form` no longer blocks its submit on `isRequired`, `type`, `minLength` or
`pattern`: React Aria marks a required field with `aria-required` only and shows no error for an empty one, so
`onSubmit` must check the values itself, or the `Form` passes `validationBehavior="native"` for the browser's checks. A
field inside a `Form` follows the form's behaviour. The native `Form` is a `View` with no browser validation, so it has
no such prop.

## The assistant: neutral by default, the product's own by choice

Stackra's assistant parts carry no product's name, mark or voice. By default they say neutral words ("Ask AI", "AI
draft", "Working…"), draw a neutral mark (a rounded tile with a four-point spark, which pulses while working and
flattens to a bar on error) and use the `--assistant-*` tokens, set on the accent's hue. A product gives its assistant
its own identity once, with `AssistantIdentityProvider` (both entries), or with the same `mark` and `text` props on
`AssistantProvider` (`@stackra/ai/react`):

```tsx
<AssistantIdentityProvider
  mark={({ side, status }) => <ProductTile side={side} isBusy={status === "working"} />}
  text={(key, values) => productWords(key, values)}
>
  <App />
</AssistantIdentityProvider>
```

- **Mark.** An element that fills the mark's square, or a function of its side (16, 20 or 28) and state. Every part
  that draws `AssistantMark` uses it: the launcher and its button, the Ask AI panel's head and answers, `AiMark`,
  `AssistantMarker`, the status line, the draft review, the approval card and the command palette's ask row. One
  `AssistantMark` can still take its own `mark`, which wins. The drawing is decorative: `AssistantMark` names it with
  its `label` or hides it from screen readers. It stays left to right in Arabic, as a logo keeps its shape. A function
  is called as the mark draws, so one that needs hooks returns its own component.
- **Words.** `text(key, values)` is asked first for each of the parts' keys (`ui::assistant.*`,
  `ui::shortcuts.ask_assistant`) and returns the product's own message, its name among them, or `undefined` to keep
  the neutral word. The product formats it from its own catalogue, so its seven locales stay its own. A part's own
  `label` still wins.
- **Colours.** A product's theme layer sets `assistant-glow-start`, `-mid`, `-end`, `assistant-shimmer`,
  `assistant-mark`, `assistant-mark-glyph` and `assistant-name`.

What a provider leaves out comes from the provider above it, so an app sets its assistant once at the root and each
screen's `AssistantProvider` keeps it.

## Other additions

| Symbol                                                        | Entry                 | Does                                                                                                                                     |
| ------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `Turnstile`                                                   | `./react`             | Cloudflare Turnstile, script-loaded on first use, posting its token under `name`; the site key is `siteKey` or `VITE_TURNSTILE_SITE_KEY` |
| `EnvironmentBanner`                                           | `./react`, `./native` | the persistent, non-dismissible strip naming a sandbox or staging environment; nothing when `isProduction` (ADR 0280)                    |
| `AiMark`                                                      | `./react`, `./native` | the sparkles mark of an AI-capable action, an agent's change or AI-generated content, always labelled (ADR 0360 decision 11)             |
| `ModeSwitch`                                                  | `./react`, `./native` | the per-user developer/normal display-mode switch; display only, never a permission (ADR 0359)                                           |
| `Dropdown`                                                    | `./react`             | `Dropdown`, `Dropdown.Trigger`, `Dropdown.Menu` (in its popover) and `Dropdown.Item` (`description`, `color="danger"`)                   |
| `Kbd`                                                         | `./react`             | HeroUI's keyboard key in HeroUI's own API (`<Kbd><Kbd.Abbr keyValue="escape" /></Kbd>`)                                                  |
| `Stat`                                                        | both                  | a headline figure: `label`, `value` (a number is formatted in the provider's locale) and an optional `badge`                             |
| `Component<P>`                                                | both                  | the class-component base the generated `#stackra/ui` facade extends (ADR 0305 rules 37 to 41)                                            |
| `tabBarIcon(name)`                                            | `./native`            | the SF Symbol a native tab bar draws for an `IconName`; Android draws none yet                                                           |
| `ListGroup`, `PressableFeedback`, `useThemeColor`, `useToast` | `./native`            | HeroUI Native's own, re-exported for a settings list, a tappable card, a navigator's colours and a screen's toast                        |

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
| `clean`         | `rm -rf dist coverage .turbo`                   |

Run one with `pnpm turbo run <task> --filter=@stackra/ui`. Components are reviewed in `apps/playground`.
