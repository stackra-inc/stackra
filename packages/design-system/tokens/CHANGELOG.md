# @stackra/tokens

## 0.39.0

### Patch Changes

- @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/errors@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/errors@0.38.0
  - @stackra/validation@0.38.0

## 0.37.1

### Patch Changes

- @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/errors@0.37.1
  - @stackra/validation@0.37.1

## 0.37.0

### Minor Changes

- 23f9404: The AI parts are generic now: Stackra names no product's assistant (STA-3880). Every `Tamo*` name is renamed to
  `Assistant*` in the same release, with no deprecated alias, so update your imports when you bump. Stackra keeps one
  neutral default (neutral words, a neutral mark, `--assistant-*` colours on the accent's hue), and a product gives its
  assistant its own name, mark and words once with the new `AssistantIdentityProvider` (both `@stackra/ui` entries), or
  with the same `mark` and `text` props on `AssistantProvider` (`@stackra/ai/react`).
  
  **Exports** (`@stackra/ui` contracts, `./react`, `./native`; `@stackra/ai` contracts and `./react`):
  
  | Before                         | Now                                 |
  | ------------------------------ | ----------------------------------- |
  | `MockTamoClientOptions`        | `MockAssistantClientOptions`        |
  | `TamoActionItem`               | `AssistantActionItem`               |
  | `TamoActionKind`               | `AssistantActionKind`               |
  | `TamoAnswerPart`               | `AssistantAnswerPart`               |
  | `TamoArtifactPart`             | `AssistantArtifactPart`             |
  | `TamoAskBox`                   | `AssistantAskBox`                   |
  | `TamoAskBoxContractProps`      | `AssistantAskBoxContractProps`      |
  | `TamoAskBoxProps`              | `AssistantAskBoxProps`              |
  | `TamoButton`                   | `AssistantButton`                   |
  | `TamoButtonContractProps`      | `AssistantButtonContractProps`      |
  | `TamoButtonProps`              | `AssistantButtonProps`              |
  | `TamoChartCell`                | `AssistantChartCell`                |
  | `TamoChartKind`                | `AssistantChartKind`                |
  | `TamoChartPart`                | `AssistantChartPart`                |
  | `TamoChartSeries`              | `AssistantChartSeries`              |
  | `TamoClient`                   | `AssistantClient`                   |
  | `TamoCollectionTools`          | `AssistantCollectionTools`          |
  | `TamoCollectionToolsProps`     | `AssistantCollectionToolsProps`     |
  | `TamoContext`                  | `AssistantContext`                  |
  | `TamoDataPartType`             | `AssistantDataPartType`             |
  | `TamoDraftReview`              | `AssistantDraftReview`              |
  | `TamoDraftReviewContractProps` | `AssistantDraftReviewContractProps` |
  | `TamoDraftReviewProps`         | `AssistantDraftReviewProps`         |
  | `TamoFieldHint`                | `AssistantFieldHint`                |
  | `TamoFormPart`                 | `AssistantFormPart`                 |
  | `TamoGhostText`                | `AssistantGhostText`                |
  | `TamoGhostTextContractProps`   | `AssistantGhostTextContractProps`   |
  | `TamoGhostTextProps`           | `AssistantGhostTextProps`           |
  | `TamoKpiMetric`                | `AssistantKpiMetric`                |
  | `TamoKpiPart`                  | `AssistantKpiPart`                  |
  | `TamoLauncher`                 | `AssistantLauncher`                 |
  | `TamoLauncherContractProps`    | `AssistantLauncherContractProps`    |
  | `TamoLauncherProps`            | `AssistantLauncherProps`            |
  | `TamoMark`                     | `AssistantMark`                     |
  | `TamoMarkContractProps`        | `AssistantMarkContractProps`        |
  | `TamoMarkProps`                | `AssistantMarkProps`                |
  | `TamoMarker`                   | `AssistantMarker`                   |
  | `TamoMarkerContractProps`      | `AssistantMarkerContractProps`      |
  | `TamoMarkerProps`              | `AssistantMarkerProps`              |
  | `TamoMenu`                     | `AssistantMenu`                     |
  | `TamoMenuContractProps`        | `AssistantMenuContractProps`        |
  | `TamoMenuProps`                | `AssistantMenuProps`                |
  | `TamoMetricFormat`             | `AssistantMetricFormat`             |
  | `TamoPanel`                    | `AssistantPanel`                    |
  | `TamoPanelContractProps`       | `AssistantPanelContractProps`       |
  | `TamoPanelProps`               | `AssistantPanelProps`               |
  | `TamoPartData`                 | `AssistantPartData`                 |
  | `TamoPartKind`                 | `AssistantPartKind`                 |
  | `TamoProvider`                 | `AssistantProvider`                 |
  | `TamoProviderProps`            | `AssistantProviderProps`            |
  | `TamoQuestionChoice`           | `AssistantQuestionChoice`           |
  | `TamoQuestionPart`             | `AssistantQuestionPart`             |
  | `TamoReportPart`               | `AssistantReportPart`               |
  | `TamoReportSection`            | `AssistantReportSection`            |
  | `TamoReviewContext`            | `AssistantReviewContext`            |
  | `TamoRunContext`               | `AssistantRunContext`               |
  | `TamoScope`                    | `AssistantScope`                    |
  | `TamoSetting`                  | `AssistantSetting`                  |
  | `TamoSettings`                 | `AssistantSettings`                 |
  | `TamoSlot`                     | `AssistantSlot`                     |
  | `TamoStatus`                   | `AssistantStatus`                   |
  | `TamoStatusContractProps`      | `AssistantStatusContractProps`      |
  | `TamoStatusLine`               | `AssistantStatusLine`               |
  | `TamoStatusLineProps`          | `AssistantStatusLineProps`          |
  | `TamoSuggestionsPart`          | `AssistantSuggestionsPart`          |
  | `TamoTableCell`                | `AssistantTableCell`                |
  | `TamoTableColumn`              | `AssistantTableColumn`              |
  | `TamoTablePart`                | `AssistantTablePart`                |
  | `TamoTasks`                    | `AssistantTasks`                    |
  | `TamoWidgetRefPart`            | `AssistantWidgetRefPart`            |
  | `createMockTamoClient`         | `createMockAssistantClient`         |
  | `resolveTamoEnabled`           | `resolveAssistantEnabled`           |
  | `useTamo`                      | `useAssistant`                      |
  | `useTamoSlot`                  | `useAssistantSlot`                  |
  | `useTamoTask`                  | `useAssistantTask`                  |
  
  New: `AssistantIdentityProvider` and `AssistantIdentityProviderProps` (both entries), and the contracts
  `AssistantIdentity`, `AssistantIdentityProviderContractProps`, `AssistantText`, `AssistantMarkSlot` and
  `AssistantMarkState`. `AssistantProviderProps` takes `mark` and `text`. `AssistantMark` takes its own `mark`, which wins.
  
  **Parts and slots** (folders, `data-slot` values, showcase slugs and playground routes, web and native):
  `tamo-ask-box` → `assistant-ask-box`, `tamo-panel` → `assistant-panel`, `tamo-launcher` → `assistant-launcher`, `tamo-ghost-text` → `assistant-ghost-text`, `tamo-draft-review` → `assistant-draft-review`, `tamo-field-assist` → `assistant-field-assist`, `tamo-status-line` → `assistant-status-line`, `tamo-menu` → `assistant-menu`, `tamo-marker` → `assistant-marker`, `tamo-button` → `assistant-button`, `tamo-collection-tools` → `assistant-collection-tools`, `tamo-mark` → `assistant-mark`. The showcase entries `free/tamo-*` are `free/assistant-*`.
  
  **Chat data parts** (`@stackra/ai`, on the wire): `data-tamo-<kind>` → `data-assistant-<kind>` for every kind (`table`,
  `chart`, `kpi`, `form`, `question`, `suggestions`, `report`, `answer`, `artifact`, `widget_ref`). A host's AI service
  sends the new names from this release on.
  
  **Words** (`ui` catalogue, seven locales): the `tamo` group is `assistant` (`ui::tamo.*` → `ui::assistant.*`), and
  `ui::shortcuts.ask_tamo` is `ui::shortcuts.ask_assistant`. The words are neutral ("Ask AI", "AI draft", "Working…");
  a product's own words come through `AssistantIdentityProvider`'s `text`.
  
  **Tokens** (`@stackra/tokens`, both themes, web and native): `tamo-glow-start` → `assistant-glow-start`,
  `tamo-glow-mid` → `assistant-glow-mid`, `tamo-glow-end` → `assistant-glow-end`, `tamo-shimmer` → `assistant-shimmer`,
  `tamo-mark` → `assistant-mark`, `tamo-mark-eyes` → `assistant-mark-glyph`, `tamo-name` → `assistant-name` (so
  `--tamo-*` → `--assistant-*`, `--color-tamo-*` → `--color-assistant-*`, and the motion step `--duration-tamo-shimmer` /
  `--ease-tamo-shimmer` → `--duration-assistant-shimmer` / `--ease-assistant-shimmer`). Their values move to the
  accent's hue (252) at the same lightness, so contrast holds; a product's theme layer sets its own.
  
  **Mark.** `AssistantMark` draws a neutral rounded tile with a four-point spark: it pulses while working (still under
  reduced motion) and flattens to a bar on error. The previous character tile moved to the product that owns it.
  
  The other packages only change comments and test fixtures that named the product.
- 1590f47: The surface ladder and the feedback family are theme defaults (STA-3748). Every theme's web and native stylesheet now
  writes the ladder (`--ground`, `--surface-edge`, `--surface-hairline`, `--surface-row-hover`, `--surface-row-selected`,
  `--surface-row-pressed`) and the feedback family (`--feedback-<status>`, `-text`, `-fill` and `-edge` for neutral,
  success, warning, danger, ai and loading) in each scheme, registered as Tailwind and Uniwind colours (`bg-ground`,
  `border-surface-edge`, `text-feedback-success`). The defaults (`SURFACE_LADDER`, `FEEDBACK_FAMILY`) alias colours the
  theme already paints, so no existing colour changes: the stackra stylesheets, with the new lines taken out, still hash to
  the release they are pinned to. A theme overrides either set with the new optional `surfaces` and `feedback` fields
  (`ThemeSurfaces`, `ThemeFeedback`, `ThemeColourRef`, `FeedbackStatus`), which `defineTheme` checks. New
  `checkSurfaceContrast(theme)` holds text at 4.5:1 and marks and the focus ring at 3:1 on the ground, the surfaces, the row tints
  and each status's fill, light and dark; `surfaceFigures` and `stackedRatio` measure the decorative edges, which the tests
  pin. `@stackra/ui`: Alert, `toast`, Chip, Badge and StatusBadge take the feedback family's `ai` and `loading` tones
  (`FeedbackTone`; the shared `Tone` is unchanged), drawn neutral with their own icon (the AI icon, the spinner or
  hourglass) and word in all seven languages, announced politely; `toast.ai` and `toast.loading` (which stays until it is
  closed) are new shortcuts; StatusBadge's new `indicator: "icon"` draws the tone's icon in the dot's place.
- 7974a56: The stackra theme's regular and bold faces now ship as TTF too, under `@stackra/tokens/fonts/raster/` (`Geist-Regular.ttf`, `Geist-Bold.ttf`, `IBMPlexSansArabic-Regular.ttf`, `IBMPlexSansArabic-Bold.ttf`, SIL OFL), for renderers that read no WOFF2: the share cards a docs site renders at build time, PDFs and canvases (STA-3788). Browsers keep loading the WOFF2 files through `fonts.css`.

### Patch Changes

- 6b6ea1e: A checked Checkbox gets its fill wherever a mixed one does (STA-3768). HeroUI paints a mixed checkbox on the control
  itself, but a checked one only through `.checkbox__control::before`, which one compiled rule raises:
  `:is(.checkbox[aria-checked=true] .checkbox__control, .checkbox[data-selected=true] .checkbox__control):before`. Where
  a stylesheet step lost that rule, a checked box drew empty while a mixed one was filled. The `stackra` and `strata`
  themes' `web.css` now write the checked fill, and an invalid checked box's `danger` fill after it, in plain selectors
  in `@layer components`. They repeat HeroUI's selectors at the same weight, so nothing changes where HeroUI's own rule
  already applies.
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [e8c0bf2]
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/errors@0.37.0

## 0.36.1

### Patch Changes

- @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/errors@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/errors@0.36.0
  - @stackra/container@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [a1f251b]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/container@0.35.0
  - @stackra/errors@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- a58031a: A theme can ask for the line look (ADR 0537, STA-3194). `ThemeLayout.look` is `"filled"` or `"line"` and optional: a
  theme that leaves it out, as every theme does today, is filled, and `defineTheme` refuses any other value with
  `layout.look is not filled or line`. `parseThemeJson` and `deriveTheme` carry it through unchanged. The web stylesheet of
  a filled theme holds no line rule and the look writes no custom property; no theme sets `"line"` yet. The `ThemeLook` type
  is exported from `@stackra/tokens/contracts`.
  
  A theme with the line look gains one rule: under `@media (pointer: coarse)`, buttons, icon buttons and fields are at least
  44 px high (and an icon button 44 px wide), inside the `components` layer. A filled theme gets no such rule, so the
  committed `themes/stackra/web.css` and `themes/stackra/native.css` are byte for byte those of 0.33.1, and no existing app
  changes.
  
  `.button--core` reads the `action`, `action-hover`, `action-pressed` and `action-foreground` palette roles first, before the
  core and the accent, for a theme whose palette defines all four; `defineTheme` refuses a palette that defines only some of
  them. A theme without them, the stackra theme included, writes the rule it always wrote. Only the theme that renders the
  stylesheet decides: app CSS or a scoped preset that sets `--action` over a stylesheet written without the roles is ignored
  by that rule.
- dcd828c: Stackra's Strata look is a theme you can opt into (ADR 0537, STA-3196). `STRATA_THEME` holds its values at source: ink on a
  warm light page and true black in dark, champagne as the one warm signal and the focus colour, the dense type scale with its
  Arabic twins, square 4 px chips and badges, 28, 32 and 40 px controls, a 0.45 disabled opacity, `ease-out` motion of 120 to
  160 ms with critically damped springs, flat materials and the region tokens of the line look. It sets `layout.look: "line"`;
  the component rules of that look come from the renderer in later releases and are empty today. `label-foreground` and the four
  `action` roles are palette entries, so no colour role is added. `STRATA_CONTRAST_PAIRS` lists every text and ground pair the
  theme holds, over the five grounds in light and dark, and `STRATA_NATIVE_THEME` is the same colours, corners and motion on
  the stackra theme's native type sizes and control heights. All three are exported from `@stackra/tokens`.
  
  The package ships `themes/strata/web.css` and `themes/strata/native.css`; import the web file in place of
  `themes/stackra/web.css` to use the look. This is opt-in: the `stackra` theme, its stylesheets and every existing export keep
  their values and their meaning.

### Patch Changes

- ee066a8: Public packages carry nothing internal (STA-2876). Examples, fixtures, comments, READMEs and changelogs use neutral
  names (acme, bistro, `dev.example`, `/Users/me`) instead of internal product, person, host, account and vault names.
  
  `@stackra/runway`: a pull request's preview host lives in the product's own zone. Set
  `environments.preview.domains.pullRequestZone` in the root runway (for example `preview.example`); a pull-request
  `publishProduct` without it is refused before any upload or write. `pullRequestPreviewHost(product, n, zone)` takes the
  zone and refuses one that is not a lowercase host name of two labels or more, and `PULL_REQUEST_PREVIEW_SETTINGS` no
  longer has `zone`.
  
  `@stackra/infra-testbed`: the boxes' EC2 key pair is a stack setting, `AwsTestbedOptions.keyPair` (Pulumi config
  `keyPair`). `TESTBED_DEFAULTS` now defaults `keyPair` to `stackra-testbed`, `keyFile` to `~/.ssh/stackra-testbed.pem`
  and `awsProfile` to `figentra`; a stack that uses another pair names it.
- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [669ea0d]
- Updated dependencies [5d0e7b5]
- Updated dependencies [7b5bc58]
- Updated dependencies [3b2742a]
- Updated dependencies [fd33bf4]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/errors@0.34.0
  - @stackra/container@0.34.0

## 0.33.1

### Patch Changes

- @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/errors@0.33.1
  - @stackra/validation@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
  - @stackra/config@0.33.0
  - @stackra/errors@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/errors@0.32.0
  - @stackra/container@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Patch Changes

- @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/errors@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- d3c8b27: Blueprint roles for the marketing pages (ADR 0501 section 9, amended 2026-11-03): each material family now sets
  `--blueprint-rule`, `-rule-width`, `-mark-size`, `-frame-radius`, `-pipe`, `-pipe-width`, `-junction-size` and
  `-dock-height`. `front` draws hairline rules mixed from the accent, pipes in the accent with `+` section marks and 10 px frames;
  `studio` keeps them quiet. `BlueprintRole` and `FAMILY_BLUEPRINT` are exported. The motion steps gain `floor` (80 ms on `steps(1)`), the blueprint's build-log reveal.

### Patch Changes

- Updated dependencies [0394e56]
- Updated dependencies [f6a087c]
  - @stackra/errors@0.30.0
  - @stackra/container@0.30.0
  - @stackra/config@0.30.0
  - @stackra/validation@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/config@0.29.0
  - @stackra/errors@0.29.0
  - @stackra/validation@0.29.0

## 0.28.0

### Patch Changes

- @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/errors@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/errors@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/errors@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/errors@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/errors@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/errors@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/errors@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
  - @stackra/validation@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/errors@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/config@0.20.0
  - @stackra/errors@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [cb26737]
  - @stackra/config@0.19.0
  - @stackra/container@0.19.0
  - @stackra/errors@0.19.0
  - @stackra/validation@0.19.0

## 0.18.1

### Patch Changes

- @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/errors@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/errors@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/errors@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/errors@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/errors@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/config@0.16.0
  - @stackra/errors@0.16.0
  - @stackra/container@0.16.0

## 0.15.0

### Patch Changes

- @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/errors@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/errors@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/errors@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/config@0.14.2
  - @stackra/errors@0.14.2
  - @stackra/validation@0.14.2

## 0.14.1

### Patch Changes

- @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/errors@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/errors@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/errors@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/errors@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/errors@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/errors@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/errors@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- e8cb518: Blueprint roles for the marketing pages (ADR 0501 section 9, amended 2026-11-03): each material family now sets
  `--blueprint-rule`, `-rule-width`, `-mark-size`, `-frame-radius`, `-pipe`, `-pipe-width`, `-junction-size` and
  `-dock-height`. `front` draws hairline rules mixed from the accent, pipes in the accent with `+` section marks and 10 px frames;
  `studio` keeps them quiet. `BlueprintRole` and `FAMILY_BLUEPRINT` are exported. The motion steps gain `floor` (80 ms on `steps(1)`), the blueprint's build-log reveal.

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/container@0.9.0
  - @stackra/config@0.9.0
  - @stackra/errors@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/config@0.8.0
  - @stackra/errors@0.8.0
  - @stackra/validation@0.8.0

## 0.7.1

### Patch Changes

- @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/errors@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/errors@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/errors@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Minor Changes

- ef62362: The stackra theme gains the champagne core beside the steel accent (ADR 0520, brand rules §39): palette roles `core`,
  `core-strong`, `core-hover`, `core-pressed`, `core-soft` and `core-foreground`, held to the brand's hex and to AA in
  `STACKRA_CONTRAST_PAIRS` (`core` 3:1 as large display text and art, `core-strong` 8.22:1 with paper). No existing value
  changes, and no other theme needs the core. The web stylesheet registers every palette and syntax colour as a Tailwind
  colour (`--color-<name>: var(--<name>)` in `@theme inline`), as the native one already did, so `text-core-strong` and
  `bg-core-strong` resolve on both; it draws `.button--core`, HeroUI's primary on the core, falling back to the accent in a
  theme without one. The native stylesheet writes `--radius-pill` as the web does (STA-2015).

### Patch Changes

- @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/errors@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/errors@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/errors@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [0b660e0]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/container@0.4.0
  - @stackra/config@0.4.0
  - @stackra/errors@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/errors@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [2d5a888]
  - @stackra/errors@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- dfa0c6a: New package, part of the Stackra Design System (ADR 0302). It holds the theme schema (`Theme`, `ColorToken` and the
  HeroUI colour roles, from `@stackra/tokens/contracts`), `defineTheme`, which validates a theme and throws
  `InvalidThemeError` listing every problem, and the pure renderers `renderWebCss` (HeroUI v3 custom properties, light on
  `:root, [data-theme="light"]`, dark on `.dark, [data-theme="dark"]`) and `renderNativeCss` (the Uniwind
  `@variant light` and `@variant dark` theme HeroUI Native reads). `STACKRA_THEME` is the default theme, with the
  values `@stackra/brand` carried, unchanged; its stylesheets ship as `@stackra/tokens/themes/stackra/web.css` and
  `native.css`, and its fonts (Geist, Geist Mono, IBM Plex Sans Arabic, OFL) as `@stackra/tokens/fonts/*`.
  `@stackra/brand` is retired: its tokens are this theme, its logos and brand assets live in the docs app.
  
  `STACKRA_THEME` derives every hex from its oklch value with the new `oklchToHex`; the hex values the kit listed for the
  HeroUI base roles did not match their oklch (dark `surface` was `#25282B`, it paints `#131518`) and are corrected. The
  oklch values are unchanged. `contrastRatio` gives the WCAG 2 ratio of two hex colours.
  
  Compared with `@stackra/brand`'s stylesheets, these CSS variables are gone: `--amber-100`, `--amber-300`,
  `--amber-500`, `--amber-700`, `--amber-900` and `--amber-deep` (use `--amber`, or `--cursor` for the caret colour);
  `--ease-enter` is now `--ease-fast` and `--ease-move` is `--ease-base`. On native, the `--color-<role>` variables are
  now the HeroUI Native names, `--<role>`.
- 57f55b7: Two motion steps join `STACKRA_THEME` (ADR 0329): `reveal` (400ms, `cubic-bezier(0.22, 1, 0.36, 1)`), for an entrance,
  and `stagger` (40ms), the delay between items revealed in a row. The web stylesheet renders `--duration-reveal`,
  `--ease-reveal`, `--duration-stagger` and `--ease-stagger`, and sets both durations to `0ms` under
  `prefers-reduced-motion: reduce`. `motionTiming(theme, name)` reads a step as milliseconds and a cubic bezier for
  animation libraries in JavaScript, and throws a `RangeError` for a missing step or a timing it cannot read.
- e99b97a: `FontFamilies` gains the optional `display` and `displayArabic` stacks, which default to `sans` and `arabic` and render
  as `--font-display` and `--font-display-arabic`. The stackra theme sets its display and `h1` to `h6` styles (and their
  Arabic twins) in them, so HeroUI's headings follow a brand's display faces; the native stylesheet registers both faces
  in `@theme`. `parseThemeJson` reads a brand theme.json's §33 font keys, with `sansArabic` as an alias of `arabic`
  (`TOKEN_PATH_ALIASES`); a key left out keeps the base's stack. New exports: `fontStackOf`, `FONT_FAMILY_VARIABLES`.
  A text style's `family` may now be `display` or `displayArabic`, so reading `theme.fontFamily[style.family]` can be
  `undefined`: use `fontStackOf` (STA-1386).
- d44e69c: The glass material (ADR 0320). `Theme` gains a required `materials` block. It holds three levels (`thin`,
  `regular`, `thick`): each one's fill share of `surface` per colour mode, a px blur and a saturation, plus the edge and
  rim-light shares. `defineTheme` validates the block.
  
  `renderWebCss` writes the material:
  
  - the levels' fills and filters in the colour blocks;
  - the factors of the four modes (`solid`, `frosted`, `glass`, `liquid`) on `[data-material]`, with liquid's sheen
    scaled by the colour scheme's rim-light share, and each mode's `thickFloor`, which makes the thick level solid in
    liquid so muted text keeps 4.5:1 on it;
  - solid fallbacks for reduced transparency, more contrast and a missing `backdrop-filter`, and a static opaque
    material where `color-mix()` is unsupported;
  - the `.material`, `.material-thin` and `.material-thick` classes.
  
  New exports: `MaterialLevel`, `MaterialMode`, `ThemeMaterials` and the part types from `./contracts`, and
  `MATERIAL_MODES` from `.`. A product theme must add a `materials` block.
- 5c23791: Layers and checks (ADR 0340).
  
  - `resolveTheme(base, layers, rootPolicy?)` folds a theme through brand layers. A `ThemeLayer` is a `ThemeDiff` with an `id`, a kebab-case `name` (`themeNameOf(id)` derives one), the theme it `extends` and an optional `LayerPolicy` (`allow` and `lock` path patterns, extra contrast pairs, separation rules).
  - The fold never throws. It refuses a wrong parent, a locked or disallowed path, a widened policy, an invalid value, a hex that is not its oklch value, and a contrast pair below its minimum. Each refusal offers the nearest passing colour for the colours the last layer changed; nothing is adjusted silently.
  - A separation breach is a notice: the theme is accepted with `requiresIconAndLabel`.
  - `checkTheme(theme, pairs?)` measures `DEFAULT_CONTRAST_PAIRS` (HeroUI's role pairs) as the components paint them. That includes HeroUI's `color-mix` hover and soft colours (`HEROUI_DERIVED_COLOURS`, through `paintedColour` and `pairRatio`), with translucent colours composited over the page. `checkSeparation` and `suggestColour` complete the set.
  - `defineTheme` is unchanged, so existing themes keep working; the gates arrive only through a policy.
  - The stackra theme gains `palette.warning-hover`, one step darker than the warning colour in both schemes. HeroUI's own warning hover left the light warning button's text at 4.22:1.
- 12fe727: `renderNativeCss` writes the theme's palette as Uniwind colours (STA-455).
  
  - Each palette entry becomes `--color-<name>` in both `@variant light` and `@variant dark`.
  - HeroUI Native's own `color-mix` steps of the same name take the theme's value, as `web.css` already does:
    `accent-soft`, `accent-soft-foreground` and `accent-hover`. So native soft chips, alerts and tags paint the
    colours `checkTheme` measures.
  - The other entries become Uniwind classes, such as `bg-accent-pressed` or a product's accent ramp.
  - The committed `themes/stackra/native.css` is regenerated. For the stackra theme, the accent label holds at least
    9.2:1 on the accent, hover and pressed steps, and the soft pair holds at least 14:1, in both schemes.
- d82cd1a: <!--
  Stackra file contract:
  Purpose: the release note of stackra-213 (STA-1370) for @stackra/tokens: the neutral steel accent.
  Boundary: release notes only.
  Runtime: none (Markdown)
  Governing contract: ADR 0177 (changesets); ADR 0463.
  -->
  
  The stackra theme's accent is neutral steel (ADR 0463, figentra/brand rules §31), superseding ADR 0319's steel blue.
  
  - `accent` and `focus` are `oklch(0.546 0.03 252)` (`#647282`) light and `oklch(0.77 0.03 252)` (`#A7B6C7`) dark.
  - `accent-hover` `#576574` / `#97A6B7`, `accent-pressed` `#495766` / `#8897A8`, `accent-soft` `#E6ECF3` / `#262C33`,
    `accent-soft-foreground` `#3C4958` / `#CED9E5`.
  - Paper on the accent is 4.53:1 (light) and ink on the dark accent 9.42:1.
  - The glass quiet buttons of ADR 0319 are unchanged. `assets/data/stackra/brand.json` gains the tagline
    ("One backend, every surface." / «أساس واحد، لكل واجهة.»).
- 3a7615d: The stackra theme gets the brand's steel blue as its accent (ADR 0319).
  
  - `accent` is `oklch(0.5 0.12 248)` light and `oklch(0.72 0.11 248)` dark, with steel-blue hover, pressed and soft steps.
  - `focus` takes the accent.
  - `accent-foreground` stays paper and ink: 5.49:1 and 7.88:1 on the accent.
  
  The web stylesheet puts HeroUI's secondary, tertiary and outline button variants and the default close button on the glass material's control fill (the thick level, floored at the frosted mode's floor, with an edge and no backdrop filter), and the ghost variant on it under the pointer. Primary and danger stay solid. Under `DesignSystemProvider` an app runs in the `solid` material by default, so its quiet buttons stay opaque until it asks for glass.
- 3f61d95: Theme tools for the playground's Theme Studio, usable by any tool:
  
  - `deriveTheme(base, knobs)`: an accent, a neutral hue and tint, a radius, the faces and a name make a full, checked theme.
  - `themeVariables`: the web custom properties, split into HeroUI's and Stackra's, per mode. `renderWebCss` now writes from it, so the order of declarations in `web.css` changed.
  - `materialModeVariables`.
  - `diffTheme` and `mergeTheme`. The merge drops unsafe keys and checks the result.
  - `exportThemeJson` (`stackra.theme/1`) and `exportThemeDiff` (`stackra.theme-diff/1`).
  - `parseThemeJson`: size-capped and checked.
  - `themeToDtcg`: W3C design tokens.
  
  New types `ThemeKnobs`, `ThemeDiff` and `ThemeVariables` in `./contracts`.
- 9fa447e: Skeleton and SkeletonGroup on web and native; the web theme stops skeleton motion under reduced motion and sweeps from the inline-start side in right-to-left.
- 9fa447e: `@stackra/ui` adds `Text` and `Heading` to `./react` (HeroUI v3 Typography) and `./native` (HeroUI Native Typography),
  with `TextType`, `HeadingType`, `HeadingLevel`, `TextAlign` and the three props contracts in `./contracts`. `Text` takes
  `type` (`body`, `small`, `caption`), `tone`, `align`, `isTruncated` and `lang`; `Heading` adds a required `level`, which
  is the `h<level>` element on the web, and a `type` that defaults to the level's. Arabic text takes the theme's `-ar`
  styles. Each app adds one `@source` line for `@stackra/ui` so Tailwind and Uniwind see its tone classes.
  
  `@stackra/tokens` adds `h4`, `h5` and `h6` and their Arabic twins to the `stackra` theme (ADR 0303 decision 9), and both
  renderers now draw HeroUI's Typography in the theme's type scale: `renderWebCss` writes an `@layer components` block
  over `.typography--*` (with `:where(:lang(ar))` twins and the weight modifiers), `renderNativeCss` writes
  `.text__root--type-*` in px and a `.type-<token>-ar` class per Arabic twin. `defineTheme` now refuses a type style whose
  `size` is not in px, whose `lineHeight` is not unitless or in px, or whose `letterSpacing` is not zero, `em` or px.
  The committed `web.css` and `native.css` are regenerated.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- 0a7eaf1: Lint: the rule-gap B-3 autofix sweep (stackra-231, owner D11). `@stackra/oxlint-config` turns on
  `unicorn/numeric-separators-style`, `unicorn/switch-case-braces`, `unicorn/prefer-string-replace-all` and
  `unicorn/catch-error-name` at `error`. `unicorn/number-literal-case` stays off: it wants uppercase hex digits and oxfmt
  prints them lowercase, so the two would fight.
  
  The packages listed change no API and no behaviour. Long numeric literals carry `_` separators, every `case` body is a
  block, `.replace(/x/g, ...)` is `.replaceAll(...)` (a plain string where the pattern was a plain string), and a caught
  error is named `error`, or `<name>Error` where an outer `error` is in scope. Log and error `cause` fields keep their key.
- a3d23d9: Rule-gap B-7 (stackra-234): `typescript/explicit-module-boundary-types` at error for packages; apps, workers, tools,
  build scripts, tests, stories and e2e specs are off.
  
  The other packages: no behaviour change. Exported functions and public class members now spell the return type they
  already had: components return `ReactElement` (or `ReactElement | null`), panel overrides their base's node type,
  Pulumi helpers an object type of their resources, and zod factories their schema type. `tableInput` keeps its inferred
  schema type with a reasoned disable.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [2787c1e]
- Updated dependencies [26f40ad]
- Updated dependencies [20f3fe9]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [59ac846]
- Updated dependencies [3b19f6d]
- Updated dependencies [150fa18]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/errors@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
