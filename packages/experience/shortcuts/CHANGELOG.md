# @stackra/shortcuts

## 0.39.0

### Patch Changes

- @stackra/icons@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/container@0.38.0
  - @stackra/icons@0.38.0

## 0.37.1

### Patch Changes

- @stackra/icons@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1

## 0.37.0

### Minor Changes

- 26fbc08: Two new parts for record drawers and stepped flows, on web and native (STA-3747).
  
  `RecordPager` lets a person move through a list without going back to it. A list publishes the order it shows right
  now (every page, after search, filters and sort) with `usePublishListOrder(key, ids)`, or hands a table's
  `onRowOrderChange` the stable `useListOrderPublisher(key)`; `<RecordPager list={key} recordId={id} onMove={show} />`
  in `Drawer.Header`, which now places it at the row's end, shows "5 of 7" with previous and next buttons. On the web, K
  and J do the same: the new standard bindings `record.previous` (`k`) and `record.next` (`j`) in `STANDARD_SHORTCUTS`,
  so a person can remap them, and the buttons' tooltips name them. The pager follows the list as it is filtered and
  sorted, hides for a record outside the view, and asks before dropping unsaved edits (`isDirty`, with the caller's
  `confirmLeave` or else the nearest `ConfirmationProvider`; with neither, a dirty record does not move). The router stays
  the app's: `onMove` gets the next id, and `swapPathId(pathname, from, to)` (from `.`) builds the same route for it.
  `RecordSaveActions` makes "Save and next" the primary action of an edit drawer while there is a next record, with Save
  beside it. `useRecordPager` and `useListOrder` give the same state for a custom layout.
  
  `SuccessState` is the last step of a drawer or wizard: an outcome icon with its word and a heading that says what was
  done, the counts (created, updated, skipped, failed) as a `KpiGroup`, each failure with its reason, what happens next
  and links to the new records. When nothing failed and there is an `onFinish`, it closes itself after
  `closeAfterSeconds` (10 by default, 0 keeps it open); the countdown is text beside Keep open, heard once by a screen
  reader, held while the tab or app is hidden, and stopped for good by any press or key in the step.
  
  The built-in icon registries now hold `chevron-up` on web and native. New words in the `ui` catalogue
  (`ui::record_pager.*`, `ui::success_state.*`) in all seven languages.

### Patch Changes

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
- Updated dependencies [4c69ecf]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
  - @stackra/contracts@0.37.0
  - @stackra/container@0.37.0
  - @stackra/icons@0.37.0

## 0.36.1

### Patch Changes

- @stackra/icons@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1

## 0.36.0

### Patch Changes

- @stackra/icons@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/icons@0.35.0

## 0.34.0

### Patch Changes

- 3b2742a: Every package now points at its home, `github.com/stackra-inc/stackra`: `repository.url`, `homepage` and `bugs` in
  each `package.json`, the CocoaPods `source` of the native modules, and the repository and issue links the playground,
  showcase, console scaffold and landing content render. The release workflow signs npm provenance from
  `stackra-inc/stackra`, and npm rejects a provenance statement whose repository differs from `repository.url`, so the
  old `figentra/stackra` value would have failed the 0.34.0 publish.
  
  `@stackra/repo-checks`: `MEMBER_METADATA` names `stackra-inc/stackra`, and the library files check compares
  `repository.url` with `MEMBER_METADATA.repositoryUrl` instead of a second literal. `@stackra/cli`: `stackra new
  package` takes the repository from `npmMetadataFor`, so a scaffold can no longer drift from the check.
- Updated dependencies [77c2cd9]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
  - @stackra/contracts@0.34.0
  - @stackra/container@0.34.0
  - @stackra/icons@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/container@0.33.1
  - @stackra/icons@0.33.1

## 0.33.0

### Patch Changes

- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/contracts@0.33.0
  - @stackra/icons@0.33.0
  - @stackra/container@0.33.0

## 0.32.0

### Patch Changes

- @stackra/icons@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0

## 0.31.0

### Patch Changes

- @stackra/icons@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/icons@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/icons@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/icons@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0

## 0.27.0

### Patch Changes

- @stackra/icons@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0

## 0.26.0

### Patch Changes

- @stackra/icons@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0

## 0.25.0

### Patch Changes

- @stackra/icons@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0

## 0.24.0

### Patch Changes

- @stackra/icons@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0

## 0.23.0

### Patch Changes

- @stackra/icons@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0

## 0.22.0

### Patch Changes

- @stackra/icons@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/container@0.21.0
  - @stackra/icons@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
  - @stackra/container@0.20.0
  - @stackra/icons@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/container@0.19.0
  - @stackra/icons@0.19.0

## 0.18.1

### Patch Changes

- @stackra/icons@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1

## 0.18.0

### Patch Changes

- @stackra/icons@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0

## 0.17.2

### Patch Changes

- @stackra/icons@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2

## 0.17.1

### Patch Changes

- @stackra/icons@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1

## 0.17.0

### Patch Changes

- @stackra/icons@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0

## 0.16.0

### Patch Changes

- @stackra/icons@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/icons@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0

## 0.14.4

### Patch Changes

- @stackra/icons@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4

## 0.14.3

### Patch Changes

- @stackra/icons@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/icons@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/icons@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1

## 0.14.0

### Patch Changes

- @stackra/icons@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0

## 0.13.0

### Patch Changes

- @stackra/icons@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0

## 0.12.0

### Patch Changes

- @stackra/icons@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0

## 0.11.1

### Patch Changes

- @stackra/icons@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1

## 0.11.0

### Patch Changes

- @stackra/icons@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/contracts@0.10.0
  - @stackra/icons@0.10.0
  - @stackra/container@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [2e43c48]
- Updated dependencies [f9c825d]
  - @stackra/contracts@0.9.0
  - @stackra/container@0.9.0
  - @stackra/icons@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/icons@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/icons@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1

## 0.7.0

### Patch Changes

- @stackra/icons@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0

## 0.6.1

### Patch Changes

- @stackra/icons@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1

## 0.6.0

### Patch Changes

- @stackra/icons@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0

## 0.5.1

### Patch Changes

- @stackra/icons@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1

## 0.5.0

### Patch Changes

- @stackra/icons@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [9c8d108]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/icons@0.4.0

## 0.3.0

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/icons@0.3.0

## 0.2.0

### Patch Changes

- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/icons@0.2.0
  - @stackra/container@0.2.0

## 0.1.0

### Minor Changes

- 2787c1e: Add `@stackra/shortcuts` (was `@stackra/kbd`), the shortcuts of the programming model v3.1. It ships the
  `Shortcut({ keys, group, icon, intents })` kind, which reads a key binding (modifiers and one key, or a chord of steps
  separated by spaces) into normal form and refuses a malformed one where the class is declared;
  `findShortcutConflicts`, which reports bindings that are the same keys on Apple devices or elsewhere and bindings that
  start another's chord; `registerShortcuts`, the generated wiring's call that records each class's derived key and
  label and refuses a conflicting batch; and the open `ShortcutContext` with `contributeShortcutContext`, through which
  other packages supply what `run(ctx)` receives. `./react` adds `useShortcuts` and `ShortcutItem` for the palette,
  `useRunShortcut`, `useShortcut`, the `ShortcutKeys` key hint (`⌘K` on Apple devices, `Ctrl+K` elsewhere, with a spoken
  label) and `ShortcutBindings`, which binds every key through TanStack Hotkeys with a 1.5 s chord timeout.
  `./testing` adds `runShortcut` and its extension point `registerShortcutTestingPart`.

### Patch Changes

- 038966e: Rule-gap B-1, B-2 and B-5 (stackra-230, owner D11). `base.jsonc` now has no warn level left: the `suspicious`
  category and `react/exhaustive-deps` are `error`, and every warning they raised (81) is fixed or carries a reasoned
  disable. `unicorn/no-array-sort` is on (a bare `x.sort();` statement passes; tests are off), with
  `no-promise-executor-return`, `unicorn/prefer-code-point`, `unicorn/prefer-structured-clone` and `unicorn/prefer-spread`.
  
  The packages listed change no API. toSorted and toReversed are ES2023 and the base lib is ES2022, so a TypeScript site
  that sorts or reverses an array it just built carries a reasoned disable; the Node-only `.mjs` tools use toSorted.
  Promise executors have block bodies; `String.fromCharCode` is `String.fromCodePoint`; byte-level `charCodeAt`, hashes
  and deliberate JSON round trips keep their form with a reason; typed-array `.slice()` copies are `new Uint8Array(x)`.
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- 65f5ac1: Turn on the rule-gap cheap set (stackra-229, owner D11): `@stackra/oxlint-config` adds `no-console` for package
  source, the `ban-ts-comment` rules (`@ts-expect-error` only in tests, with a description), about 30 bug-catchers and
  autofixes at error, and the react, jsx-a11y and small React rules on every `.tsx` file. The other packages fix the
  sites these rules flag: `Set` lookups, date clones, merged imports, explicit button types, stable default props and
  reasoned disables. `twiml`, `renderHtml` and `resolveDocument` now throw a `TypeError` on an unknown instruction or
  block kind instead of emitting nothing for it.
- e756399: Publish to the Stackra registry (ADR 0453): every free `@stackra/*` package is `"private": false` (ADR 0461) with `publishConfig` `{ access: public, provenance: true }` and no registry of its own; the release workflow's `registry` input, `https://npm.stackra.figentra.com/`, is the one place it is set. The packed manifest drops the repo-only `@stackra/source` export condition. `@stackra/runway` types `providers.npm` (`registry`, `scope`); `@stackra/repo-checks` refuses a member `publishConfig.registry`; `stackra new` writes none.
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [9fa447e]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [914465a]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [e756399]
- Updated dependencies [d19a3d5]
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/icons@0.1.0

Written by Changesets on release; never edited by hand.
