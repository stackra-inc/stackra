# @stackra/ui

## 0.39.0

### Patch Changes

- @stackra/icons@0.39.0
  - @stackra/tokens@0.39.0
  - @stackra/shortcuts@0.39.0
  - @stackra/config@0.39.0
  - @stackra/container@0.39.0
  - @stackra/contracts@0.39.0
  - @stackra/i18n@0.39.0
  - @stackra/validation@0.39.0

## 0.38.0

### Patch Changes

- f9d7761: Code-scanning fixes from the 9 December security audit (STA-3975, SEC-08). `htmlToText` (`@stackra/support`) and
  `richTextPlainOf` (`@stackra/ui`) strip tags and comments until nothing changes, so a nested fragment such as
  `<scr<b>ipt>` no longer leaves a tag in the text. The XLSX reader's XML check (`@stackra/data-transfer`) drops comments
  and CDATA the same way. The file-contract lint rule (`@stackra/coding-standard`) no longer backtracks exponentially on
  a long shebang line. `stackra gen` writes generated import specifiers through one escaper that also escapes `<`, `>`,
  U+2028 and U+2029; today's generated files do not change. Runway's Encore deploy tree replaces every `*` of a
  package `imports` target, as Node does. The Electron sign-in listener draws its loopback port with `randomInt`. No
  API changes and nothing to do on upgrade.
- Updated dependencies [7b479cf]
  - @stackra/contracts@0.38.0
  - @stackra/i18n@0.38.0
  - @stackra/shortcuts@0.38.0
  - @stackra/config@0.38.0
  - @stackra/container@0.38.0
  - @stackra/validation@0.38.0
  - @stackra/icons@0.38.0
  - @stackra/tokens@0.38.0

## 0.37.1

### Patch Changes

- @stackra/icons@0.37.1
  - @stackra/tokens@0.37.1
  - @stackra/shortcuts@0.37.1
  - @stackra/config@0.37.1
  - @stackra/container@0.37.1
  - @stackra/contracts@0.37.1
  - @stackra/i18n@0.37.1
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
- 63ce4ec: `Frame variant="phone"` now reads as an iPhone: the 390 by 844 point screen in a thin `graphite-900` device with a `graphite-700`
  band (the same in light and dark, never a brand tint), concentric radii, a status bar (9:41, signal, wi-fi and battery
  from the icon set, mirrored in right-to-left), the Dynamic Island and the home indicator, all scaled to the width
  given through container units (288 px by default; `className="w-56"` scales it). The content sits inside the 59 and 34
  point safe areas as whole items: pass the screen's parts as direct children and an item that does not fit is left out
  instead of cut, with a soft fade into the bottom safe area. The `window` bar now sits on the surface with a hairline
  (no grey band), neutral dots and the address in a pill that ends in an ellipsis before the dots; `window` keeps one soft
  shadow, while `plain` and `schematic` lie flat with one fine edge. `UI_ICONS` gains `signal`, `wifi` and
  `battery-full`. An Android phone and a native `Frame` are follow-ups.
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
- c497af8: `AttachmentCard` shows an upload's virus check, on web and native (STA-3799). The new `scan` prop takes `AttachmentScan`:
  
  - `scanning`: the card says "Checking for viruses" beside a spinner, as a polite status. The file can't be opened or downloaded until the check ends.
  - `blocked`: the file failed the check. The card shows the danger tone, a shield mark and "Blocked: it failed the virus check" as an alert. It shows no preview, and only the remove button stays.
  
  A failed upload, or an upload still running, shows before the check. The words are in all seven languages. The kit registers the `shield-alert` mark itself on both runtimes.
- bdefc19: Add `BottomDock`, a panel along the bottom of a desktop app's main area, on web (STA-3811). It is 220 px tall with a 36 px head of tabs, then the app's own actions, over the selected tab's panel, which scrolls inside.
  
  - The app owns the tabs (`tabs`: a stable `id`, the words and an optional `count`) and draws the selected tab's panel with `renderPanel(id)`, so a tab can move to another place and keep its content. A count shows only above zero and is part of the tab's name ("Problems, 3 items").
  - The top edge resizes the dock from 120 to 480 px. A drag lands on 120, 220 or 360 when it comes close, the arrow keys move it 8 px, Shift with them goes to the next step, and a double-click puts back the starting height.
  - A collapse button folds the dock to its head and back, and `onClose` adds a close button.
  - `tabMenu(id)` gives each tab the app's own menu, such as "Move to" another place, opened by a right-click or Shift+F10; `onTabAction(id, action)` reports the choice.
  - The selection, the height and the collapsed state can each be owned by the app or left to the dock.
  
  A phone has no dock, so there is no native twin: show the same tabs one at a time in a sheet. The words are in all seven languages.
- b497540: Confirm by cost (STA-3049): an action declares what a mistake would cost and the cost picks how the person confirms
  it, the same on web and native. `ActionCost` is `free` (runs at once), `reversible` (runs, then a toast offers Undo),
  `unsaved` (press again within four seconds; inside an overlay, a confirm inside it), `people` and `money` (an
  AlertDialog whose words name who is reached or the amount) and `irreversible` (type the name, then press and hold).
  `confirmationOf(cost, { place, asksReason })` is the one rule, with `ActionConfirmation` and `ConfirmationPlace`;
  `typedNameMatches` (forgives case, spaces, Unicode form and marks; an empty name never matches) and `reasonProblemOf`
  back it. New components on both entries: `CostButton` (one union of props per cost, so a cost requires the words it
  needs), `PressAgainButton`, `InlineConfirm` with the `useUnsavedGuard` hook for an overlay's own dismissal,
  `HoldConfirmDialog`, and `ReasonDialog` (STA-3360, STA-3033), which hands the trimmed reason to `onConfirm` for the
  audit log and can ask for the name too. `StepUpProvider` and `useStepUp` let an action with `isStepUpRequired` ask the
  person to prove who they are, through the product's own sign-in, before it runs. `AlertDialog` gains `isLoading`, and a
  promise from `onConfirm` keeps it open and busy until it settles (closing when it resolves, staying open when it
  rejects); returning `false` keeps it open. New words under `ui::confirm`, `ui::press_again_button`,
  `ui::hold_confirm_dialog` and `ui::reason_dialog` in all seven locales.
- 139b2f7: `DataTable` remembers each person's rows per page and can keep its state in the address bar (STA-3146).
  
  - `pageSizeKey="people"` offers 10, 20, 50 and 100 rows per page (20 to start, or the engine's own size when it is
    one of them) and keeps the choice for each person in each organisation: the `scope` and `storage` of the new
    `CollectionAdaptersProvider`. Without a scope nothing is read or written, so a shared device never shows one person's
    choice to another. The table's own engine pages its rows when `pageSizeKey` is set. The pager's "Rows per page"
    select reuses the existing `pagination.per_page` words, so no new words were added.
  - `hasUrlState` keeps the search, filters, sort and page in the address, as `?q=ada&f.status=paid&sort=name.asc&page=2`
    (quick filters as `f.<column>`, any other rule tree whole as `filter`): a filtered list can be shared as a link,
    opens as it was on a reload, and Back undoes a filter. Typing replaces the history entry; any other change adds one.
    The first such table on a page owns the address; others keep their state in memory; the app's own keys are kept.
    The router is injected as a `CollectionAddress` (`read`, `write(query, { replace })`, optional `subscribe`) through
    `CollectionAdaptersProvider`; `WINDOW_COLLECTION_ADDRESS` is the browser default and
    `createMemoryCollectionAddress` serves tests and demos.
  - `onRowOrderChange(ids)` hears the ids of every row shown, across the pages, in the order of the visible sort,
    filters, search and grouping, so a record pager can step through them. `useCollection` now returns `matchedRows`
    (every matching row, sorted, before paging).
  - A `DataTable` left without `isVirtualized` now draws only the rows in view when it draws more than 50 rows
    (`VIRTUALIZE_ABOVE`); pass `isVirtualized={false}` to keep every row in the page. `DataView` is unchanged.
  - New for any list on the engine: `usePageSizeMemory`, `useCollectionAddress`, `useRowOrderChange`; from
    `@stackra/ui`: `PAGE_SIZES`, `DEFAULT_PAGE_SIZE`, `VIRTUALIZE_ABOVE`, `WINDOW_COLLECTION_ADDRESS`,
    `LOCAL_COLLECTION_MEMORY_STORAGE`, `collectionAddressOf`, `collectionAddressWith`, `createMemoryCollectionAddress`
    and `rowOrderOf`; from `@stackra/ui/contracts`: `CollectionAdapters`, `CollectionAddress`, `CollectionAddressState`
    and `CollectionMemoryStorage`.
- bc5e0b6: One drawer width scale, and the drawer's width menu, notice band, layer strips and drawer area (STA-3811). `DrawerWidth`
  is the one scale for every side drawer: `narrow` 400 px, `standard` 640 px (the default), `wide` 960 px and `full`.
  The plain `Drawer` (web and native) and the drawers addressed by the URL (`RouteDrawer`, `StackedDrawer`,
  `OverlayDrawer`) take it as `width`; the resize edge snaps to 400, 640 and 960, Shift with the arrows steps between
  them (the arrows alone move the edge 8 px, the Splitter's rule), Home goes to 400, and a width remembered on an old
  step reads as the nearest new one. `ResourceDrawer`'s head is 56 px with a
  16 px title and gains the width menu (Narrow, Standard, Wide, Full, the width now checked; W opens it), which sets and
  remembers the width as the edge does, `full` included; its foot is 56 px, and `notice` puts one `Alert` in a polite
  live region under the head. A layer under the top one is drawn at the top width plus 28 px per layer between, dimmed
  and inert, with a 28 px strip that names it and goes back to it. `DrawerArea` wraps the main area so drawers stand over
  it only, 8 px in from its edges, with the scrim on the area alone; `useDrawerLayer()` gains `width`, `canSetWidth` and
  `setWidth`.
  
  Migration: `size` is deprecated on both drawers for one minor release and still works, drawn at the nearest step. On
  `Drawer`, `sm` is `width="narrow"`, `md` (560 px, the old default) and `lg` (720 px) are `width="standard"` (640 px).
  On the URL drawers the old `narrow` (560 px, the old default) and `standard` (760 px) are `width="standard"`, and the
  old `wide` (1040 px) is `width="wide"` (960 px); the names match the new scale but not its pixels, so pass `width`
  rather than keeping `size`. `DrawerSize`, `RouteDrawerSize` and `useDrawerLayer().size` are deprecated with them.
- 9c9cf95: New `EditorTabs`, on the web (STA-3811): the closable document tab strip over a workbench. Each tab shows an icon, a label that ends in an ellipsis past 260 px and an unsaved dot that is also spoken, with a "Close <label>" button. Delete, Backspace and the middle button close a tab, Alt with an arrow moves it, and a right-click or Shift+F10 opens its menu. A "+" and the app's own actions end the strip, which scrolls sideways with an "All tabs" menu when the tabs overflow.
  
  New `TabHosts`, on the web: the places tabs move between. A tab's menu offers "Move to" each other host, and a tab dragged onto another host's strip lands where it is dropped. `selectionAfterClose` and `moveTab` (from `.`) help the app pick the next tab and apply a move. The words are in all seven languages.
- a519cb0: `Image` and `Thumbnail` take a `loading` prop, `"eager"` or `"lazy"` (STA-3686). It reaches the rendered `<img>`, so
  the first picture of a hero above the fold can load at once and stop holding back the page's largest paint. The
  default stays `"lazy"` (or `"eager"` with `isPriority`), so existing screens do not change. Unlike `isPriority` it
  does not raise the fetch priority or skip the fade-in. React Native has no lazy loading, so the native components
  accept the prop and ignore it.
- e57ebe3: The layout parts default to phone-safe sizing (STA-3690). On the web, the children of `Stack`, `Cluster` and `Grid`
  may now shrink below their content (`min-width: 0`), and a `Stack` block placed at the start, centre or end (not
  stretched) is capped at the column's width, so a long chat line or a cost footer wraps inside its part instead of
  overflowing it at 360 to 390 px. A stretched block is already the column's width and gets no cap, so a component's
  own narrower width (a `RangeCalendar`) is kept. `Cluster` still wraps by
  default. Two opt-outs: `isSingleLine` keeps a `Cluster` on one line (web and native), and `isContentSized` lets the
  children keep their content's minimum width (web only; native layout already shrinks).
  These defaults have no specificity, so a child's own width class still wins: a `max-w-md` card in a `Stack` keeps
  its width, and a `min-w-48` field in a `Cluster` keeps its minimum.
- e5cf005: `Button` takes `isMainAction`: its view's one main action, drawn in the core variant (STA-3811). With it the types refuse any other variant, so a secondary, quiet or destructive button can never be one. One per view stays the caller's rule: a dialog or a drawer has its own.
  
  - The keycap: on the web, its `shortcut` (or its `action`'s) sits in an inset keycap at the inline end, the left in Arabic, with its keys left to right. The keys join its accessible name ("Approve A"). Pressed, the keycap sinks: the theme's pressed shadow and 1 px of travel, with no travel under reduced motion. Without a key, or with hints hidden, it is the flat core button.
  - The route: while its work runs (`isLoading`, or the promise `onPress` returns, which keeps it busy until it settles), a thin line travels along its bottom edge in place of the spinner. When the promise resolves, the route ends in a check, said as "Done", for the theme's `hold`. A rejection, or `isLoading` turning false, ends it without the check. Reduced motion holds the line still.
  
  A phone has no keys to show, so on native the main action is the flat core button, busy while its work runs. The "Done" is in all seven languages.
- 0c97d2f: One error list (STA-3746): a failure reads the same in a toast, inline and on an error page, on web and native.
  `failureOf(error, { codes })` sorts any caught value (a refusal or ADR 0140 envelope by code, then category, an HTTP
  status, a transport or `fetch` network failure, anything else as `server`) into a `FailureKind` (`validation`,
  `permission`, `entitlement`, `expired`, `not-found`, `conflict`, `rate-limited`, `network`, `unavailable`,
  `integration`, `server`) with its one `FailureStep` (`retry`, `reload`, `sign-in`, `settings` or `none`), and reads the
  code, the reference (`correlationId`) and the field errors it carried; the app's own codes win. Each kind is worded
  once under `ui::failure` in all seven locales. `toast.failure(error, { onStep })`, the new `InlineError` and
  `ErrorState` read those words and draw the next step when the app says what it does (`onStep`). `ErrorState` now takes
  an `error` alone (its `title` is optional: the kind's words fill it), and shows a `reference` with a copy button under
  the message (STA-3360). `useFailure(error)` gives any other part the failure and its words.
- 8144045: The Sidebar takes three layouts and three fold states (STA-3811). `layout` is `grouped` (the default: the places under their headings, the open place's pages under it), `two-level` (a strip of the places beside the open place's pages) or `workspace` (grouped, with a Today card on top). `state` (`open`, `folded`, `hidden`) with `onStateChange` folds every layout to the same 52 px strip of the places, in the same order, and a hidden sidebar peeks while the pointer rests on its edge. The Sidebar also takes `density="compact"` for 30 px rows, the person's pin (`isPinned`, `onPinnedChange`), and rows with a `code`, a `status` and `meta`. The folded rail is now 52 px wide, and a double click on a resizable `Sidebar.Rail` resets the width, so a press alone no longer folds an open resizable sidebar.
  
  New on the web: `NavigationRail`, the 52 px strip of an app's places; the SidePanel's `strip` state, with `SidePanel.Strip` and `SidePanel.StripItem`; and `FoldNote`, the "Folded to make room" note with Keep open. `adaptiveAsidesOf` (from `.`) decides which aside folds to make room. The words are in all seven languages.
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
- 709c80a: Requirements Center parts for web and native (STA-3735, ADR 0545): what a member needs to publish its own branded app
  to the App Store and Google Play. `RequirementsCenter` switches between the stores, shows the chosen store's
  `RequirementsChecklist` (the store's readiness, then each requirement with its status, "Required" chip, next step,
  what blocks it and the usual wait) and opens the pressed requirement's `RequirementStepsDrawer` (a sheet on native):
  the numbered steps with their links, the documents needed, the usual wait, the last automatic check, the
  `RequirementAttestForm` for an attested requirement (a confirmation, a text or a checked URL) and only the actions its
  state allows (Start, I am waiting on the store, Run check, Mark as done), one of them the main action, plus a
  `ContactSupportButton` that sends a message and names the conversation it opened. `RequirementStatusChip` shows a
  state with an icon and a word. Every action is a promise the host passes; the parts show it pending and a failure in
  the catalogue's words, never the server's text. The four states (loading, empty, error with a retry, ready) are drawn.
  New contract types (`RequirementItem`, `RequirementsStoreChecklist`, `RequirementActions` and the
  props contracts, with the `RequirementStore`, `RequirementStatus`, `RequirementCheckKind`, `RequirementAnswerKind` and
  `RequirementActionKind` values), the core helpers `localizedTextOf`, `requirementActionsOf` and `isRequirementUrl`,
  four newly registered icons (`circle-dashed`, `circle-dot`, `hourglass`, `message-circle`) and new words under
  `ui::requirements` in all seven locales.
- 7d8d35f: Drawers addressed by the URL (STA-3051). `RouteDrawer` is a drawer whose open state is a route: a link opens it, a
  reload keeps it at the same step (`useDrawerStep`, `?step=2`, written with replace) and Back closes it; `onClose`
  leaves the route after the exit animation. `StackedDrawer` opens a layer over the drawer it is declared in
  (`useDrawerStack().open(id)`, addressed by `?layer=`); a stack holds three layers, the third opens as a page and a
  fourth is refused. `OverlayDrawer` is the overlay base, built on `Sheet`: sizes `narrow` (560 px), `standard`
  (760 px), `wide` (1040 px) and `full` (`RouteDrawerSize`), an inner edge that resizes from 480 to 1280 px and snaps
  within 40 px of a size, a width remembered per `kind`, a bottom sheet below 900 px and a form on the full screen
  below 640 px (`isForm`), the inline end in right-to-left, one scrim (the page colour at 55 % over a 6 px blur, solid
  under reduced transparency), a `preview` beside the drawer with no scrim, and a transition gate (`OVERLAY_GATE`) so
  the next overlay opens only once nothing moves. `ResourceDrawer` is the shared layout: Back, title, subtitle, chips
  and Close; a pinned toolbar; one scrolling body; a sticky footer with one primary action that ⌘↵ presses. Escape
  closes the top layer (an open picker first) and `useDrawerLayer().setDirty(true)` makes Close, Cancel, Back, Escape
  and ⌘[ ask inside the drawer before dropping edits; focus goes back to what opened the drawer. `@stackra/ui` imports
  no router: `DrawerUrlProvider` takes a `DrawerUrl` adapter (read a parameter, replace some), and
  `useHistoryDrawerUrl()` is the one for a page with no router. `Sheet` gains the web-only `onAnimationEnd`,
  `backdropClassName`, `contentClassName` and `contentStyle`. `Drawer` is unchanged.
- a05c8a2: `Modal` takes `size="window"`, a large window centred over the app for settings and other big pages (STA-3811). It is 80 % of the viewport's width, held between 960 and 1200 px, by 86 % of its height, held between 640 and 860 px, with the theme's modal corners and overlay shadow, over the backdrop colour at 45 % with no blur, so the app stays in view around it.
  
  - `Modal.Expand` (⤢) fills the screen with the window and a second press restores it. It is named, and its tooltip says, "Expand" or "Restore", in all seven languages. The app places it on the pages that need the room, and the window fills the screen only while one is mounted.
  - `isExpanded`, `defaultExpanded` and `onExpandedChange` let the app own the state and remember it on the device; the package stores nothing.
  - `onOpenOutside` runs on Mod+Shift+Enter (⇧⌘↵), so the app can open the page outside the window. The cheat sheet lists it as "Open outside the window".
  - Below a 1024 px viewport the window is a full-screen sheet that rises from the bottom, with no Expand. On native it is a full-screen page.
  
  The dialog carries its shape as `data-window` (`window`, `expanded` or `sheet`), and `ModalWindowShape` lists them.
- cc206ea: Add `Splitter`, the one accessible resize handle for every edge between two zones, on web (STA-3811). It is a focusable window splitter (`role="separator"` with its orientation, value, bounds and a name in all seven languages) on the shared `useResizeHandle`, and the caller owns the size.
  
  - A drag lands on a snap step (`steps`) it comes within 8 px of, and a double-click goes back to `defaultValue`.
  - The arrow keys move the edge 8 px, Shift with them goes to the next step, and Home and End go to the ends. With `onCollapse`, Enter or a drag past half the smallest size collapses the box.
  - It works on both axes, and a vertical one follows the reading direction, so right-to-left mirrors it.
  
  `Sidebar.Rail`, `SidePanel.Handle`, `SplitView`, `Drawer`, the drawers addressed by the URL and `BottomDock` now draw it, with the shell's steps (the sidebar 200, 280, 360 and 480; the side panel 300, 380, 480 and 600; a split view 360, 440 and 560; the dock 120, 220 and 360; the drawers 400, 640 and 960). Their props don't change, but their handles do: the arrow keys move 8 px instead of 16 (the drawers addressed by the URL step between 400, 640 and 960 with Shift now, and move 8 px without it), and every handle has a double-click reset. `useSidePanel()` also returns the panel's `defaultWidth`.
- 7557c6f: New `StatusBar` on the web (STA-3811): the 26 px bar along the bottom of a desktop app's frame. It is a landmark named "Status" that holds a start group and an end group of 22 px items: `StatusBar.Item` for plain words and `StatusBar.Button` for an item that opens what it reports. An item can carry an icon, a dot and a tone from the feedback family; the tone is drawn in the theme's colours and also said in words, and `isLive` reads an item's changes out politely. The arrow keys move between the bar's buttons, the words truncate instead of wrapping, and right-to-left mirrors the bar. A phone has no status bar, so the part is web only. The words are in all seven languages.
- 6e55de0: New `IdentityCheckDialog`, "Confirm it's you", on web and native (STA-3799). Before a sensitive action, it asks the person to prove it is them:
  
  - with their passkey, offered first;
  - or with a code sent to their email, typed into an `OtpInput` that checks itself once it is full.
  
  If the passkey fails, the code can't be sent, or the code is wrong, the dialog says so. It closes once the person is confirmed, or when they give up.
  
  It confirms in place, so the page and the refused request stay. For a re-authentication through the provider's hosted sign-in, `@stackra/identity`'s `StepUpDialog` stays the part to use.
  
  New `retryAfterStepUp(send, confirm, options)` (from `.`) confirms, then retries. When the server refuses with `step_up_required` (`isStepUpRefusal`), it asks `confirm`, then re-sends the request with the same idempotency key. `useStepUpPrompt()` turns the dialog into that `confirm`.
  
  The words are in all seven languages.
- 00530b1: `Turnstile` is invisible by default (STA-3681). It renders with `appearance: "interaction-only"` (a box shows only
  when Cloudflare asks the visitor to act, and takes no room until then), `execution: "render"` (the check runs on
  mount, so the token is ready before a submit) and `refresh-expired: "auto"` (an expiring token is renewed with no
  visible change). Its theme and language follow the nearest `DesignSystemProvider`. Every Cloudflare render option
  and callback is now a prop (`appearance`, `execution`, `refreshExpired`, `refreshTimeout`, `theme`, `language`,
  `size`, `action`, `cData`, `tabIndex`, `responseField`, `retry`, `retryInterval`, `feedbackEnabled`, `onSuccess`,
  `onExpired`, `onBeforeInteractive`, `onAfterInteractive`, `onTimeout`, `onUnsupported`). A `ref` holds a
  `TurnstileHandle` with `waitForToken(timeoutMs)`, `getToken`, `reset` and `execute`, and `waitForTurnstileToken(form)`
  does the same wait from a form; both reject with `TurnstileTimeoutError` so a submit can wait quietly instead of
  showing a bot-check error. Pass `appearance="always"` to keep the old always-visible box.
- 18abaa9: New `ViewerStack`, on web and native (STA-3799). It shows who else is on a record now: small avatars (three by default), a "+N" count that a screen reader hears as "N more people", and the counts as text ("5 viewing · 1 editing"). It draws nothing while nobody else is there. `RecordViewer` adds `isEditing` to `AvatarGroupItem`. The words are in all seven languages.

### Patch Changes

- 70f442b: A data table that keeps its state in the address now follows Back to the entry before its last change. The table's own writes do not announce, so React's snapshot of the address stayed one write behind, and a Back to exactly that entry looked like no change: the table stayed on the later page, sort or filter. It now renders once more after each write, so the snapshot is current (STA-3146).
- d88fdaa: The native `RecordPager` no longer announces its place when it first shows. The list's order usually arrives a render after the pager mounts, so the first place drawn was announced as if the person had moved; the place is now said only when it changes from one shown place to another (STA-3747).
- 7c3699c: Every `@deprecated` tag now says when it was deprecated, what to use instead and the release that removes it
  (STA-3928, ADR 0131 amendment 2026-12-09): the old drawer `size` props and enums (`DrawerSize`, `RouteDrawerSize`,
  `RouteDrawerLayer.size`) were deprecated in 0.37.0 and are removed in 0.38.0, as is the `useHaptics` alias of
  `useHaptic()`. No behaviour changes.
- 47cb720: Invite-first store accounts for member apps (STA-3666), the half after the key upload of #1616.
  `@stackra/infra-mobile` adds the invite records and their moves: `storeInviteOf` starts a Google Play service-account
  invite (`playServiceAccountEmail` builds the e-mail of the scope's own publishing account) or an App Store Connect App
  Manager invite; `markStoreInviteSent`, `recordAppStoreKey` (the platform's individual key, by key id and vault name only),
  `checkStoreInvite` (the `check()`: every app releasable through the `StoreAccessProbe` port, each claimed for one
  scope at once through the atomic `StoreAppClaims` port) and `revokeStoreInvite` move it between `not_connected`, `invited`, `verified` and
  `revoked` (`StoreAccountStatus`); `storeInviteSteps` lists the member and platform steps (`StoreInviteStep`) with the
  e-mail to copy and the next step. Another scope's invite is refused (`StoreInviteRefusedError`). Other modules read the state through the
  `StoreAccountStatusReader` port and the `storeAccountStatusOf` query (`StoreAccountStatusView`: state, usable or not,
  the next step and who takes it, the apps; no e-mail and no key). `@stackra/ui` adds
  `StoreAccountConnection` on web and native: the state per store, the next step, the numbered steps with copy buttons,
  the apps covered, who added it and when, and the Start, "I've sent the invite", Check and Disconnect actions, in all
  seven languages and right to left in Arabic.
- 6374f52: Accessibility fixes the playground's axe and layout checks found (STA-3866):
  
  - `RequirementsChecklist` rows and `MarkerMap` list rows are named by all of their visible text, so axe's label-in-name rule (WCAG 2.5.3) passes.
  - An idle `LiveCursor` fades only its arrow and its tag's border, so the collaborator's name keeps 4.5:1.
  - `SuccessState`'s "What failed" and "What happens next" parts are named groups, not region landmarks, so two success states on a page no longer repeat a landmark.
  - `TerminalDemo` paints each line's sign (`✓`, `❯`, `$`, `?`) as CSS generated content, so axe's contrast check is no longer left undecided.
  - `BentoCard` draws its art under the heading and lines, not behind them, and the media over the art stands on the card's surface, so no text sits on the art's pixels.
  - A static floating `TabBar` can shrink in a grid or flex parent, so the pill never runs off a 320 px phone.
  - `SchedulingBoard` names every slot's column header (off the hour, for screen readers only) and draws the now marker inside the header of its column, as the grid pattern needs.
- af62775: `@stackra/ui` declares `@gorhom/bottom-sheet` as an optional peer (`^5.2.9`, the range `heroui-native` asks for), as
  it does every other native peer it probes (STA-3590 follow-up). An app that installs it now gets a version check from
  its package manager; an app without it still opens `Drawer` and `Sheet` as the React Native `Modal` sheet. Nothing
  changes at runtime.
- ae71c4f: A selecting `List` names each option by its `label`, or else by all of its visible text, even when the app draws a
  row's title, description or end content with `Text` (STA-3614). Before, React Aria handed the row's first `Text` the
  option's label slot, so a screen reader heard only the name ("Walk Studio") and never the state, plan or counts, a
  `label` had no effect, several parts shared one id, and axe reported `label-content-name-mismatch` on every row. The
  list now clears React Aria's text slots around a row's content.
- eb088e1: `SchedulingBoard` (STA-3866, owner ruling "clip labels"): the slot row has one column header per hour, spanning its slots with `aria-colspan`, and the hour's label is truncated to that cell, so no label lies over a neighbour or under the pinned corner. Under 2.5 rem a booking shows only its tone and edge, and its accessible name keeps its words. A parent's item and a parent's closure, on web and native, are drawn with a dotted edge instead of faded, so their words keep 4.5:1.
- 9256b5b: `SchedulingBoard`: a booking is at least 24 px wide plus its 1 px inset (WCAG 2.2 SC 2.5.8), so a short booking on the two-week timeline can still be pressed. An hour's label in the slot header is drawn above the next slots' headers it runs over, so axe can read its background (STA-3866).
- 7036724: A full-width `SearchField` squeezed under 5.5 rem (a phone's app header) hides its search glyph, so its input keeps a 24 px target (WCAG 2.2 SC 2.5.8) instead of shrinking to 16 px (STA-3866).
- be114b6: `SegmentedControl` puts its selected highlight under the chosen option in Arabic and every other right-to-left
  locale (STA-3708). On the web the thumb is placed with `inset-inline-start` from the option's logical start, so a
  measurement taken before the page's `dir` flipped stays right, and it is measured again when the track resizes. On
  native the thumb is anchored at the logical `start` edge and moved by the option's logical start, read from the
  row's own layout, so it is right under a global RTL and a per-view `direction` alike. No new props.
- a695726: `Stepper` keeps its labels apart at phone width (STA-3709). Across the top, each label now stays inside its own
  step: it wraps at spaces, breaks a word longer than the column instead of running into the next step, and stops at
  two lines. The steps keep at least 0.5rem between neighbours, at 360 and 390 px, in English and Arabic. The clamp is
  visual only, so a screen reader still reads every label in full. A vertical stepper is unchanged.
- Updated dependencies [23f9404]
- Updated dependencies [4c69ecf]
- Updated dependencies [12192e7]
- Updated dependencies [efa4706]
- Updated dependencies [ed73bf9]
- Updated dependencies [32bd94a]
- Updated dependencies [e8c0bf2]
- Updated dependencies [1590f47]
- Updated dependencies [6b6ea1e]
- Updated dependencies [7974a56]
- Updated dependencies [26fbc08]
  - @stackra/tokens@0.37.0
  - @stackra/shortcuts@0.37.0
  - @stackra/contracts@0.37.0
  - @stackra/config@0.37.0
  - @stackra/container@0.37.0
  - @stackra/validation@0.37.0
  - @stackra/i18n@0.37.0
  - @stackra/icons@0.37.0

## 0.36.1

### Patch Changes

- @stackra/icons@0.36.1
  - @stackra/tokens@0.36.1
  - @stackra/shortcuts@0.36.1
  - @stackra/config@0.36.1
  - @stackra/container@0.36.1
  - @stackra/contracts@0.36.1
  - @stackra/i18n@0.36.1
  - @stackra/validation@0.36.1

## 0.36.0

### Patch Changes

- 80ffca2: Native charts render in an app without the optional `@shopify/react-native-skia` and `victory-native` peers
  (STA-3589). Before, `<Sparkline>` and a `<Stat sparkline={…}>` threw `TypeError: Cannot convert null value to object`:
  `useChartPaint` and the sparkline destructured `Skia.Color(…)`, which the missing-peer stand-in answers with `null`.
  Colours are now read by `colorChannelsOf` (Skia's parser when it is installed, a CSS parser for hex, `rgb()` and
  `oklch()` when it is not), the press state by `useChartPress` (a still one without victory-native), the radar and
  radial charts build their Skia paths only when Skia is installed, and `ChartExport` offers no image share without
  it. Without the peers a chart draws no plot but keeps its accessible name and spoken value; the view-drawn charts
  (heatmap, funnel, waffle and the like) draw as before.
- 5a63f34: The native `Drawer` and `Sheet` open in an app without the optional `@gorhom/bottom-sheet` peer (STA-3590). Before,
  they rendered HeroUI Native's `BottomSheet.Content`, which is undefined without that peer, and threw "Element type is
  invalid … got: undefined". They now draw through `BottomSheetLayer`: HeroUI Native's sheet when the peer is installed,
  else a React Native `Modal` sheet with the same props (backdrop, `isDismissable` for the scrim and the Android back
  button, `label`, a modal container for screen readers, the inset and the bottom safe area), which does not drag or
  snap. A `Select`, `ComboBox`, `ModelPicker`, `MoneyField` currency picker or `Menu` that asks for a bottom sheet opens
  as HeroUI Native's dialog (a menu, its popover) without the peer. The README documents the optional peer.
- 557ccae: `VoiceInput` (web and native) takes `stopLabel`, `statusLabels` and `cancelHintLabel`, which win over the
  `ui::voice_input.*` catalogue (STA-3591). Before, an app without a Stackra i18n provider could pass only the idle
  button name: "Stop recording" and every status word, which is also what a screen reader announces, stayed English.
  `statusLabels` holds the words by state (`listening` is the recording announcement) and `cancelled`; a state left
  out keeps the catalogue's word. All seven catalogues, Arabic included, hold every voice-input word, now checked by a
  test.
- Updated dependencies [b9a59f8]
  - @stackra/config@0.36.0
  - @stackra/icons@0.36.0
  - @stackra/tokens@0.36.0
  - @stackra/i18n@0.36.0
  - @stackra/shortcuts@0.36.0
  - @stackra/container@0.36.0
  - @stackra/contracts@0.36.0
  - @stackra/validation@0.36.0

## 0.35.0

### Minor Changes

- 6ad379f: Live collaboration parts for web and native (STA-3422, ADR 0346 decision 4). `CursorLayer` wraps a surface and draws
  the collaborators' live cursors over it on a click-through overlay, turning surface units into screen points with a
  `viewport` (pan and zoom), so a caller writes no positioning style. `LiveCursor` is one pointer with a name tag (an
  optional image and activity line) that glides to each position and fades while idle. `PresenceBar` shows who is here
  as avatars ringed in their cursor colour with an active, idle or away dot and word, a "+N" count, an optional "Show
  cursors" switch and a slot for the app's own controls; with `onMemberPress` each person is a button. `presenceSlotOf`
  gives a person the same colour slot (the theme's `chart-1` to `chart-5`) in the bar and on the layer. New contract
  types `PresenceStatus`, `PresenceMember`, `CursorLayerItem`, `CursorLayerViewport` and the three props contracts; new
  words under `ui::presence_bar` in all seven locales.

### Patch Changes

- dc2c4df: Charts take the caller's own words for the phrases they write themselves (STA-3457). `FunnelChart` takes a
  `conversionLabel(share)` prop for the line under each step, given the share already formatted as a percent in the
  locale; `HeatmapChart` and `CalendarHeatmap` take `lessLabel` and `moreLabel` for the two ends of the scale under the
  grid. Web and native both read them. Without them, the `ui` catalogue's `funnel_chart.conversion`, `chart.less` and
  `chart.more` answer in the active locale, as before; those words exist in all seven locales, so an app that loads the
  `ui` catalogue into its `I18nProvider` already gets "من المرحلة السابقة", "أقل" and "أكثر" on Arabic pages. An app that
  does not load it now has a prop for each phrase instead of English it cannot replace.
- 4a2a90f: Avatars, picker options and buttons now pass WCAG 2.5.3 (Label in Name) checks and announce their keys
  (STA-3480). The web `Avatar` paints its initials as CSS generated content from `data-initials` (marked
  `data-slot="avatar-initials"`), so an avatar inside a named control, such as an account menu trigger named
  "Account menu for Casey Member", no longer leaves "CM" as visible DOM text outside the control's name; the sidebar
  rail's monogram does the same. An option with a description in `Select`, `ComboBox`, `Autocomplete`, `EntityPicker`
  and `Listbox` is now named by its label and description together, so axe's `label-content-name-mismatch` rule passes
  it; before, a React Aria label slot named it by the label alone. The web `Button` now forwards an
  `aria-keyshortcuts` the caller passes, on a button and on a link, so a key the app binds itself (a global Ctrl+K /
  ⌘K search drawn with a `ShortcutHint` child) is announced; before, React Aria dropped it and the shortcut ref stripped
  it. A `shortcut` or `action` binding still announces its own keys and wins over it. A test that read an avatar's
  initials from `textContent` reads `data-initials` instead.
- 5bc9dbe: Prerendered pages now hydrate with a `MediaPlayer` or a `DataView`, and an `Image` can paint before hydration
  (STA-3479, STA-3453). The web `MediaPlayer` and `DataView` read whether the page may go full screen through a new
  internal hook, `useFullscreenEnabled`, which answers `false` on the server and while hydrating; before, they read
  `document.fullscreenEnabled` while rendering, so the browser's first render drew a full-screen button the server had
  not drawn and React refused to hydrate the page (minified error #418). The button now appears on the render right after
  hydration. `Thumbnail` and `Image` take a new `isPriority` prop for a first-paint image, such as a large picture above
  the fold: on the web the image is `loading="eager"` with `fetchpriority="high"` and fully opaque in the server's
  markup, so it paints before React hydrates and does not hold back the page's largest paint; on native it shows as
  soon as it loads, with no fade. Without it nothing changes: images load lazily and fade in.
- 1856557: Three gaps the Studio pass found are closed (STA-3434). `StackedMeter` takes a `totalLabel(used, max)` prop for the
  caller's own "used of whole" words, and each amount in that line is now wrapped in Unicode directional isolates, so a
  currency amount such as "US$ 250.00" keeps its order on an Arabic page; before, the bidi algorithm reordered it into
  "US$ 250.00 US$ of 101.80". Without the prop the `ui` catalogue's `stacked_meter.total` answers in the active locale,
  as before. The web `ScrollArea` takes a `ref` (the scrolling element) and an `onScroll` handler, so a live view such as
  a log that follows its newest line can read and set its scroll position. `WidgetFrame` takes a `headingLevel`
  (3 by default), so a dashboard directly under a page's `h1` can draw its panel titles as `h2` and skip no level; the
  look does not change, and native, which has no heading levels, still marks the title a header. A test that read the
  meter's total as plain "50 of 100" now finds each amount between U+2068 and U+2069.
- Updated dependencies [a1f251b]
- Updated dependencies [31613c2]
- Updated dependencies [8e0fd54]
- Updated dependencies [8e0fd54]
  - @stackra/config@0.35.0
  - @stackra/contracts@0.35.0
  - @stackra/container@0.35.0
  - @stackra/icons@0.35.0
  - @stackra/tokens@0.35.0
  - @stackra/i18n@0.35.0
  - @stackra/shortcuts@0.35.0
  - @stackra/validation@0.35.0

## 0.34.0

### Minor Changes

- 2e0edff: The web `Form` now validates through ARIA (`validationBehavior="aria"`) by default, with or without a schema `form`.
  Before, only the form given a schema `form` set it, so a form without one kept React Aria's `native` default and every
  consumer had to pass `validationBehavior="aria"` itself.
  
  **Behaviour change for a `Form` without a schema handle (`form`):** before this release the browser blocked its
  submit when a field was empty but `isRequired`, or broke its `type`, `minLength` or `pattern`, and showed the
  browser's own message. Now the submit goes through: React Aria marks a required field with `aria-required` only and
  shows no error for an empty one, so `onSubmit` receives the empty or malformed values. To keep the old behaviour, pass
  `validationBehavior="native"` to that `Form`; otherwise check the values in `onSubmit`. An explicit value always wins
  over the default. A `Form` with a schema handle already validated through ARIA and is unchanged. The native `Form` is
  unchanged: it is a `View` with no browser validation.
  
  `@stackra/tenancy`: the `MembersPage` invite form and the `OrganizationPage` profile form do not check their values
  themselves, so each now passes `validationBehavior="native"` and keeps blocking an empty or malformed submit as before.
- 3f09896: Web components carry new data attributes a theme can select (ADR 0537, STA-3193). They are new public styling hooks;
  no class, style, prop or existing attribute changes, and no style in this release reads them:
  
  - `Table`: every body cell of a column not in `fixedColumns` has `data-type`, the column's value kind (`text`,
    `number`, `choice`, `date` or `boolean`; `text` when the column sets none or an unknown one).
  - `Tabs`: the root always has `data-variant` (`primary` when no variant is given, `secondary` or `steps`), so `steps`
    is told apart from the `secondary` look it is drawn on. A caller's own `data-variant` is written over.
  - `Stat`: the label has `data-stat-part="label"` and keeps HeroUI's own `data-slot="typography"`; the figure has
    `data-slot="stat-value"`.
  - `KpiGroup`: the card root has `data-kpi-group` and keeps HeroUI's `card` slot; the row of tiles has
    `data-slot="kpi-group"`.
  - `Sidebar`: a group's heading has `data-slot="sidebar-group-label"`, the bar that marks the current entry
    `data-slot="sidebar-menu-marker"` and an entry's icon wrapper `data-slot="sidebar-menu-icon"`.
  - `Avatar`: a square avatar has `data-shape="square"`; a caller's own `data-shape` is kept.
  - `Badge`: a badge with no visible content (none, a boolean or an empty string) has `data-dot`; `0` is not a dot.
- 0c8927b: The web `TabBar` takes `variant` (`floating`, the default, or `docked`), and `TabBarVariant` is exported from `@stackra/ui/contracts` (STA-3125, ADR 0317 as amended on 2026-12-03). **Behaviour change:** the default look is now a floating pill, 62 px high, clear of the screen edges, with the current tab on an `accent-soft` lozenge, a 24 px icon over a 10 px label; pass `variant="docked"` for the earlier full-width bar with its top rule. In both looks a tab that is not current is drawn in `foreground`, not `muted`. A fixed bar now renders a hidden block of its own height after it, so a page that scrolls the document ends above the bar; a page that scrolls inside its own container pads itself. The native `TabBar` takes no `variant` and is unchanged.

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
- 850b9f1: `AppHeader` keeps its search and its account on a narrow bar. At 375 px a node title (breadcrumbs, a logo) was `shrink-0`
  and took the row, so the search field fell to 0 px and the account button was pushed past the edge of the bar. The title
  now gives way first: a string title truncates, and a node title shrinks only to its own minimum content and is never
  clipped, so a logo keeps its width and a focus ring is never cut. The search slot asks for a 6rem basis and grows into
  spare room (`basis-24`, `grow`) while it holds a search, giving way after the title but 20 times as readily as the start
  slot's button (`shrink-20`), and stays the `flex-1` gap when it is empty, `false` included. The end slot still never
  shrinks. At 375 px with breadcrumbs, a search and two actions the bar no longer overflows, the account control stays on
  the bar and the search keeps a usable width. The start button is never narrower than before: with three actions on a
  320 px bar it can still be as narrow as 2 px, as it already could. Breadcrumbs as a title wrap onto more lines on a narrow
  bar, so the bar can grow taller, until `Breadcrumbs` gets a collapse mode (a follow-up); a bar whose fixed parts alone are
  wider than the bar still overflows. `SiteHeader` keeps its brand on one line (`whitespace-nowrap`), and a plain string
  brand stays semibold, as the string title it was drawn as before; a node brand keeps its own weight. The native
  `AppHeader` is not changed.
- ba35adf: A figure in a `KpiGroup` band is never split, cut or run over its neighbour (STA-3065). `AED 4,106,489.85` used to run
  under the next tile: a figure's size stepped down by its tile's width alone, whatever the figure's length, and the equal
  columns of the one row (from the card's 36rem) were narrower than a long figure at its smallest size.
  
  Inside a band, `Stat` now also sizes its figure by its own length. From the step its tile allows it steps down to fit all
  of the text on one line, then to 1.25rem with a break after the currency, then, only if the amount itself will not fit,
  down to 1rem. The no-break space that separates a currency code (three capitals) or symbol from its amount (`Intl` writes
  it so) becomes an ordinary space, so that is the one place a figure breaks; any other no-break space (`3 of 5`,
  `98,4 %`, a group separator) stays, and nothing inside an amount is ever broken. There is no ellipsis and no title. The
  widths are estimates for Geist, so with another font loaded a figure can be wider than the room it was sized for.
  
  Inside a `KpiGroup`, a `Stat` or `Kpi` declares the width its figure needs (through a new `KpiBandContext`, not a selector
  into its markup). The band is a wrapping row: two to a row below the card's 36rem; from it, one row when the tiles'
  minimum widths fit, and when they add up to more than the band it wraps to fewer to a row (for example six tiles of
  `AED 4,106,489.85` in a 720px band are a row of five and one alone). The divider of a tile that starts a wrapped row is
  not seen. This is the Band of ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119, owner): one row when the tiles
  fit at their minimum widths, further rows when they do not, and no figure cut, split or scrolled out of view (but see the
  one limit below).
  
  One limit remains: when a figure at 1rem is wider than the band itself (for example a 10.5em figure at a 32px root font in
  a 342px band), the tile's minimum width overrides its `max-w-full`, the tile runs past the band, and the band's sideways
  clip hides digits at its end edge.
  
  Outside a band nothing changes: `Stat` and `Kpi` keep their classes, line height, step sizes and text (including a
  no-break space), and a missing value still renders nothing. The `Kpi` icon tile is unchanged.
- c4886cf: The `@stackra/ui` tarball now carries `THIRD_PARTY_NOTICES.md`, the MIT licence and provenance of the chart code
  ported from shadcn/ui (the tooltip, legend, centre label, pie figure and the area, bar, line, radar and radial bar
  charts). Before, the notices lived only at the repository root, which npm never packs, so an installed copy shipped
  the ported code without the licence text it requires. The headers of those files now name their upstream commit on
  real comment lines instead of a literal `\n`, and the legend's header names its port as well.
- Updated dependencies [422f765]
- Updated dependencies [5ef9f71]
- Updated dependencies [77c2cd9]
- Updated dependencies [88a9d1a]
- Updated dependencies [741de3c]
- Updated dependencies [cf7a1e7]
- Updated dependencies [669ea0d]
- Updated dependencies [83f6a35]
- Updated dependencies [8a465a8]
- Updated dependencies [e4c3068]
- Updated dependencies [5d0e7b5]
- Updated dependencies [ee066a8]
- Updated dependencies [3c789d1]
- Updated dependencies [3b2742a]
- Updated dependencies [a58031a]
- Updated dependencies [dcd828c]
  - @stackra/config@0.34.0
  - @stackra/validation@0.34.0
  - @stackra/contracts@0.34.0
  - @stackra/tokens@0.34.0
  - @stackra/container@0.34.0
  - @stackra/i18n@0.34.0
  - @stackra/icons@0.34.0
  - @stackra/shortcuts@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [bf2c6ea]
  - @stackra/contracts@0.33.1
  - @stackra/shortcuts@0.33.1
  - @stackra/config@0.33.1
  - @stackra/container@0.33.1
  - @stackra/i18n@0.33.1
  - @stackra/validation@0.33.1
  - @stackra/icons@0.33.1
  - @stackra/tokens@0.33.1

## 0.33.0

### Minor Changes

- 22493bf: `PdfPreview` (`@stackra/ui/react`) shows a PDF in the browser's own viewer: a sandboxed frame that sends no referrer, with a download button as the fallback where the browser shows no PDF in a page (many mobile WebViews). No PDF library is added. A cross-origin link (the signed object-storage URL it is meant for) may run the viewer's scripts in its own origin; a same-origin link gets no scripts, so the frame can never lift its sandbox.

### Patch Changes

- 41a5ff0: `Alert` gets the first package e2e proof: a page and a Playwright spec that check, in a real browser, that each tone announces itself, that there are no console errors, and that the `ar` project lays the document out right to left. Adds the `test:e2e` script.
- Updated dependencies [4937622]
- Updated dependencies [82c2718]
- Updated dependencies [93d63bb]
- Updated dependencies [93d63bb]
  - @stackra/i18n@0.33.0
  - @stackra/config@0.33.0
  - @stackra/contracts@0.33.0
  - @stackra/icons@0.33.0
  - @stackra/tokens@0.33.0
  - @stackra/shortcuts@0.33.0
  - @stackra/container@0.33.0
  - @stackra/validation@0.33.0

## 0.32.0

### Patch Changes

- 54db249: `CalendarSystem` (`@stackra/ui/contracts`) is now the list of `@stackra/i18n`'s `CalendarSystem`, the one source the date
  formatting and a tenant's `DisplaySettings.calendar` read. Same values and the same frozen list, so nothing that uses it
  changes.
- Updated dependencies [9ddce28]
  - @stackra/config@0.32.0
  - @stackra/icons@0.32.0
  - @stackra/tokens@0.32.0
  - @stackra/i18n@0.32.0
  - @stackra/shortcuts@0.32.0
  - @stackra/container@0.32.0
  - @stackra/contracts@0.32.0
  - @stackra/validation@0.32.0

## 0.31.0

### Minor Changes

- 7179d1a: `ChatFormPart` (`@stackra/panel/react`) draws an action's form in a chat turn from its JSON Schema input: one field per key, drawn as a screen draws it, prefilled by the assistant, with uploads through the host's `upload`, and sent as the person's answer. `useZodFormHandle` (`@stackra/ui/form`) runs a form over a zod schema with no class, and `useSchemaFormHandle` now builds on it. `TamoFormPart` gains `id`, which the host answers with the sent values, as a question's.

### Patch Changes

- Updated dependencies [0f05f60]
  - @stackra/i18n@0.31.0
  - @stackra/icons@0.31.0
  - @stackra/tokens@0.31.0
  - @stackra/shortcuts@0.31.0
  - @stackra/config@0.31.0
  - @stackra/container@0.31.0
  - @stackra/contracts@0.31.0
  - @stackra/validation@0.31.0

## 0.30.0

### Minor Changes

- 85cd1b5: `@stackra/ui` adds `ApprovalCard`, a tool call that waits for a person: what will run, its input and risk, and Approve
  and Deny until it is answered or expires. `@stackra/ai`'s `ChatSurface` now also draws a turn's AI SDK UI message parts
  in order (text, reasoning, sources, a tool approval as an `ApprovalCard`, and each `data-tamo-<kind>` part through the
  host's `renderers`), and `./contracts` adds the typed data of Tamo's chat parts (`TamoPartKind`, `TamoPartData`).
- d3c8b27: Blueprint primitives for marketing pages on the web (STA-2041), drawn from the `--blueprint-*` roles:
  `BlueprintSection` (a ruled band with `+` marks at its top corners), `Frame variant="schematic"` (a striped title bar
  on the blueprint frame radius), `Schematic` and `SchematicNode` (named parts joined by measured orthogonal pipes with
  junction squares, drawn in on 80 ms floor steps at the full motion level, mirrored in right-to-left by measuring) and
  `SectionDock` (a sticky bar of section links with scroll-spy and a status line that is not a live region; under `md`
  the other links stay reachable and show while focused). `Illustration` draws a landing drawing in four token-coloured
  mask layers (`<src>.<tone>.svg` for ground, dots, line and core) and never mirrors. `useFloorSteps` is the one
  whole-step reveal behind `Schematic`, `TerminalDemo` and other floor-step motion. `DitherArt` gains `mode="glyphs"`
  (code characters in the mono font), `glyphs` and `sun` (moves the core glow, measured from the inline start); in
  right-to-left a dot field now mirrors as a whole, while glyphs never mirror. In left-to-right its defaults draw exactly
  as before.
  
  `ButtonLink`: a link drawn as a Stackra button (the `core` variant and `pill` shape included), for a call to action
  that navigates without script.
- d3c8b27: Landing components for marketing pages on the web (STA-2041): `DitherArt` (the six brand patterns as a Bayer 8×8
  dither on a canvas, still under reduced motion, over a required poster), `Frame` (window, phone or plain, on a 10 px
  frame radius), `BentoCard` (with an optional product theme), `PackageList`, `TerminalDemo` (a recorded CLI session
  played a whole line at a time) and `PropsPlayground` (live props with a theme and direction switch scoped to the
  preview). Tabs gain `variant="steps"` and AppHeader `variant="transparent"` (sticky, clear until the page scrolls).

### Patch Changes

- Updated dependencies [17fafdd]
- Updated dependencies [4ce80a2]
- Updated dependencies [8c17109]
- Updated dependencies [f6a087c]
- Updated dependencies [ef49e63]
- Updated dependencies [d3c8b27]
  - @stackra/contracts@0.30.0
  - @stackra/container@0.30.0
  - @stackra/tokens@0.30.0
  - @stackra/shortcuts@0.30.0
  - @stackra/config@0.30.0
  - @stackra/i18n@0.30.0
  - @stackra/validation@0.30.0
  - @stackra/icons@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [b4b6422]
  - @stackra/container@0.29.0
  - @stackra/icons@0.29.0
  - @stackra/tokens@0.29.0
  - @stackra/shortcuts@0.29.0
  - @stackra/config@0.29.0
  - @stackra/i18n@0.29.0
  - @stackra/validation@0.29.0
  - @stackra/contracts@0.29.0

## 0.28.0

### Patch Changes

- @stackra/icons@0.28.0
  - @stackra/tokens@0.28.0
  - @stackra/shortcuts@0.28.0
  - @stackra/config@0.28.0
  - @stackra/container@0.28.0
  - @stackra/contracts@0.28.0
  - @stackra/i18n@0.28.0
  - @stackra/validation@0.28.0

## 0.27.0

### Patch Changes

- @stackra/icons@0.27.0
  - @stackra/tokens@0.27.0
  - @stackra/shortcuts@0.27.0
  - @stackra/config@0.27.0
  - @stackra/container@0.27.0
  - @stackra/contracts@0.27.0
  - @stackra/i18n@0.27.0
  - @stackra/validation@0.27.0

## 0.26.0

### Patch Changes

- e5da198: The web `Button` takes `href` and `target`: with an `href` (and not disabled or loading) it renders an accessible
  link, React Aria's `Link` with the button's HeroUI classes, the composition `PageActions` already uses, so it
  navigates through the nearest `RouterProvider`. HeroUI v3's button has no `as` and dropped `href`, so
  `<Button as="a" href>` rendered a button that went nowhere. Without `href` it is unchanged.
- @stackra/icons@0.26.0
  - @stackra/tokens@0.26.0
  - @stackra/shortcuts@0.26.0
  - @stackra/config@0.26.0
  - @stackra/container@0.26.0
  - @stackra/contracts@0.26.0
  - @stackra/i18n@0.26.0
  - @stackra/validation@0.26.0

## 0.25.0

### Patch Changes

- @stackra/icons@0.25.0
  - @stackra/tokens@0.25.0
  - @stackra/shortcuts@0.25.0
  - @stackra/config@0.25.0
  - @stackra/container@0.25.0
  - @stackra/contracts@0.25.0
  - @stackra/i18n@0.25.0
  - @stackra/validation@0.25.0

## 0.24.0

### Patch Changes

- @stackra/icons@0.24.0
  - @stackra/tokens@0.24.0
  - @stackra/shortcuts@0.24.0
  - @stackra/config@0.24.0
  - @stackra/container@0.24.0
  - @stackra/contracts@0.24.0
  - @stackra/i18n@0.24.0
  - @stackra/validation@0.24.0

## 0.23.0

### Patch Changes

- 6edeee4: Peers no longer fork a product's install. pnpm gives a package one variant per set of resolved peers, so an optional
  peer one member installs and another does not split every dependent in two: a product with connectors (react-dom for
  their tests) and a pglite service resolved two copies of @stackra/integrations, whose classes then failed each other's
  checks. `@stackra/database`'s test-only packages (PGlite and its extensions, Faker, Testcontainers) are no longer peers:
  its testing entry loads them from the member running the tests, as their devDependencies. `react-dom` is a required peer
  of `@stackra/ui`, `@stackra/app` and `@stackra/notifications`. `stackra validate` refuses a test-only package as a
  library's peer and an optional `react-dom` (`forking-peers`).
- dee48f0: The class-component base `Component<P>` (web and native) declares React's class surface as types only (`state`,
  `context`, `setState`, `forceUpdate`), so tsc takes a subclass as a JSX element and a `ComponentType` with its props
  checked. Nothing is emitted: the compiled component is still a function.
- @stackra/icons@0.23.0
  - @stackra/tokens@0.23.0
  - @stackra/shortcuts@0.23.0
  - @stackra/config@0.23.0
  - @stackra/container@0.23.0
  - @stackra/contracts@0.23.0
  - @stackra/i18n@0.23.0
  - @stackra/validation@0.23.0

## 0.22.0

### Patch Changes

- @stackra/icons@0.22.0
  - @stackra/tokens@0.22.0
  - @stackra/shortcuts@0.22.0
  - @stackra/config@0.22.0
  - @stackra/container@0.22.0
  - @stackra/contracts@0.22.0
  - @stackra/i18n@0.22.0
  - @stackra/validation@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies [a785356]
- Updated dependencies [f184d12]
  - @stackra/contracts@0.21.0
  - @stackra/validation@0.21.0
  - @stackra/shortcuts@0.21.0
  - @stackra/config@0.21.0
  - @stackra/container@0.21.0
  - @stackra/i18n@0.21.0
  - @stackra/icons@0.21.0
  - @stackra/tokens@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [a7b7e58]
- Updated dependencies [667a3b5]
  - @stackra/container@0.20.0
  - @stackra/validation@0.20.0
  - @stackra/icons@0.20.0
  - @stackra/tokens@0.20.0
  - @stackra/shortcuts@0.20.0
  - @stackra/config@0.20.0
  - @stackra/i18n@0.20.0
  - @stackra/contracts@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [58e3066]
- Updated dependencies [cb26737]
- Updated dependencies [bac874e]
  - @stackra/contracts@0.19.0
  - @stackra/config@0.19.0
  - @stackra/shortcuts@0.19.0
  - @stackra/container@0.19.0
  - @stackra/i18n@0.19.0
  - @stackra/validation@0.19.0
  - @stackra/icons@0.19.0
  - @stackra/tokens@0.19.0

## 0.18.1

### Patch Changes

- @stackra/icons@0.18.1
  - @stackra/tokens@0.18.1
  - @stackra/shortcuts@0.18.1
  - @stackra/config@0.18.1
  - @stackra/container@0.18.1
  - @stackra/contracts@0.18.1
  - @stackra/i18n@0.18.1
  - @stackra/validation@0.18.1

## 0.18.0

### Patch Changes

- @stackra/icons@0.18.0
  - @stackra/tokens@0.18.0
  - @stackra/shortcuts@0.18.0
  - @stackra/config@0.18.0
  - @stackra/container@0.18.0
  - @stackra/contracts@0.18.0
  - @stackra/i18n@0.18.0
  - @stackra/validation@0.18.0

## 0.17.2

### Patch Changes

- @stackra/icons@0.17.2
  - @stackra/tokens@0.17.2
  - @stackra/shortcuts@0.17.2
  - @stackra/config@0.17.2
  - @stackra/container@0.17.2
  - @stackra/contracts@0.17.2
  - @stackra/i18n@0.17.2
  - @stackra/validation@0.17.2

## 0.17.1

### Patch Changes

- @stackra/icons@0.17.1
  - @stackra/tokens@0.17.1
  - @stackra/shortcuts@0.17.1
  - @stackra/config@0.17.1
  - @stackra/container@0.17.1
  - @stackra/contracts@0.17.1
  - @stackra/i18n@0.17.1
  - @stackra/validation@0.17.1

## 0.17.0

### Patch Changes

- @stackra/icons@0.17.0
  - @stackra/tokens@0.17.0
  - @stackra/shortcuts@0.17.0
  - @stackra/config@0.17.0
  - @stackra/container@0.17.0
  - @stackra/contracts@0.17.0
  - @stackra/i18n@0.17.0
  - @stackra/validation@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [5bf8ad3]
  - @stackra/validation@0.16.0
  - @stackra/icons@0.16.0
  - @stackra/tokens@0.16.0
  - @stackra/config@0.16.0
  - @stackra/i18n@0.16.0
  - @stackra/shortcuts@0.16.0
  - @stackra/container@0.16.0
  - @stackra/contracts@0.16.0

## 0.15.0

### Patch Changes

- @stackra/icons@0.15.0
  - @stackra/tokens@0.15.0
  - @stackra/shortcuts@0.15.0
  - @stackra/config@0.15.0
  - @stackra/container@0.15.0
  - @stackra/contracts@0.15.0
  - @stackra/i18n@0.15.0
  - @stackra/validation@0.15.0

## 0.14.4

### Patch Changes

- @stackra/icons@0.14.4
  - @stackra/tokens@0.14.4
  - @stackra/shortcuts@0.14.4
  - @stackra/config@0.14.4
  - @stackra/container@0.14.4
  - @stackra/contracts@0.14.4
  - @stackra/i18n@0.14.4
  - @stackra/validation@0.14.4

## 0.14.3

### Patch Changes

- @stackra/icons@0.14.3
  - @stackra/tokens@0.14.3
  - @stackra/shortcuts@0.14.3
  - @stackra/config@0.14.3
  - @stackra/container@0.14.3
  - @stackra/contracts@0.14.3
  - @stackra/i18n@0.14.3
  - @stackra/validation@0.14.3

## 0.14.2

### Patch Changes

- Updated dependencies [896c8a3]
  - @stackra/container@0.14.2
  - @stackra/icons@0.14.2
  - @stackra/tokens@0.14.2
  - @stackra/shortcuts@0.14.2
  - @stackra/config@0.14.2
  - @stackra/i18n@0.14.2
  - @stackra/validation@0.14.2
  - @stackra/contracts@0.14.2

## 0.14.1

### Patch Changes

- @stackra/icons@0.14.1
  - @stackra/tokens@0.14.1
  - @stackra/shortcuts@0.14.1
  - @stackra/config@0.14.1
  - @stackra/container@0.14.1
  - @stackra/contracts@0.14.1
  - @stackra/i18n@0.14.1
  - @stackra/validation@0.14.1

## 0.14.0

### Patch Changes

- @stackra/icons@0.14.0
  - @stackra/tokens@0.14.0
  - @stackra/shortcuts@0.14.0
  - @stackra/config@0.14.0
  - @stackra/container@0.14.0
  - @stackra/contracts@0.14.0
  - @stackra/i18n@0.14.0
  - @stackra/validation@0.14.0

## 0.13.0

### Patch Changes

- @stackra/icons@0.13.0
  - @stackra/tokens@0.13.0
  - @stackra/shortcuts@0.13.0
  - @stackra/config@0.13.0
  - @stackra/container@0.13.0
  - @stackra/contracts@0.13.0
  - @stackra/i18n@0.13.0
  - @stackra/validation@0.13.0

## 0.12.0

### Patch Changes

- @stackra/icons@0.12.0
  - @stackra/tokens@0.12.0
  - @stackra/shortcuts@0.12.0
  - @stackra/config@0.12.0
  - @stackra/container@0.12.0
  - @stackra/contracts@0.12.0
  - @stackra/i18n@0.12.0
  - @stackra/validation@0.12.0

## 0.11.1

### Patch Changes

- @stackra/icons@0.11.1
  - @stackra/tokens@0.11.1
  - @stackra/shortcuts@0.11.1
  - @stackra/config@0.11.1
  - @stackra/container@0.11.1
  - @stackra/contracts@0.11.1
  - @stackra/i18n@0.11.1
  - @stackra/validation@0.11.1

## 0.11.0

### Patch Changes

- @stackra/icons@0.11.0
  - @stackra/tokens@0.11.0
  - @stackra/shortcuts@0.11.0
  - @stackra/config@0.11.0
  - @stackra/container@0.11.0
  - @stackra/contracts@0.11.0
  - @stackra/i18n@0.11.0
  - @stackra/validation@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies [e57b9a1]
  - @stackra/config@0.10.0
  - @stackra/contracts@0.10.0
  - @stackra/icons@0.10.0
  - @stackra/tokens@0.10.0
  - @stackra/i18n@0.10.0
  - @stackra/shortcuts@0.10.0
  - @stackra/container@0.10.0
  - @stackra/validation@0.10.0

## 0.9.0

### Minor Changes

- 681d01a: Five web components in `@stackra/ui/react` from the UI build list (STA-1981). `Autocomplete` wraps HeroUI v3's
  Autocomplete with the single ComboBox contract: a select whose list opens with a search box that narrows it.
  `ColorField` wraps HeroUI v3's ColorField with ColorPicker's field contract, a typed `#rrggbb` value with a swatch
  of it. `ColorSwatch` wraps HeroUI v3's ColorSwatch and also draws a colour React Aria cannot parse, such as a token's
  `var()`. `Flag` draws a country's flag from its ISO code (or a language tag's region) with `flagOf`. `MarkerMap`
  places pins by projection on an SVG, with no map tiles, beside a selectable `List` of them in a `SidePanel`.

### Patch Changes

- Updated dependencies [e80a99b]
- Updated dependencies [2e43c48]
- Updated dependencies [e8cb518]
- Updated dependencies [f9c825d]
  - @stackra/validation@0.9.0
  - @stackra/contracts@0.9.0
  - @stackra/tokens@0.9.0
  - @stackra/container@0.9.0
  - @stackra/icons@0.9.0
  - @stackra/config@0.9.0
  - @stackra/i18n@0.9.0
  - @stackra/shortcuts@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [7dd35b3]
  - @stackra/container@0.8.0
  - @stackra/icons@0.8.0
  - @stackra/tokens@0.8.0
  - @stackra/shortcuts@0.8.0
  - @stackra/config@0.8.0
  - @stackra/i18n@0.8.0
  - @stackra/validation@0.8.0
  - @stackra/contracts@0.8.0

## 0.7.1

### Patch Changes

- @stackra/icons@0.7.1
  - @stackra/tokens@0.7.1
  - @stackra/shortcuts@0.7.1
  - @stackra/config@0.7.1
  - @stackra/container@0.7.1
  - @stackra/contracts@0.7.1
  - @stackra/i18n@0.7.1
  - @stackra/validation@0.7.1

## 0.7.0

### Patch Changes

- @stackra/icons@0.7.0
  - @stackra/tokens@0.7.0
  - @stackra/shortcuts@0.7.0
  - @stackra/config@0.7.0
  - @stackra/container@0.7.0
  - @stackra/contracts@0.7.0
  - @stackra/i18n@0.7.0
  - @stackra/validation@0.7.0

## 0.6.1

### Patch Changes

- @stackra/icons@0.6.1
  - @stackra/tokens@0.6.1
  - @stackra/shortcuts@0.6.1
  - @stackra/config@0.6.1
  - @stackra/container@0.6.1
  - @stackra/contracts@0.6.1
  - @stackra/i18n@0.6.1
  - @stackra/validation@0.6.1

## 0.6.0

### Minor Changes

- d53d9d3: Button gains `variant="core"` and `shape="pill"`, and Heading and Text gain `tone="core"`, for the Stackra champagne
  core (STA-2016). `core` draws HeroUI's primary filled by the theme's `core-strong` (web `button--core`, native
  `bg-core-strong`). A pill takes the theme's `--radius-pill`. Heading draws `core` at the looks h1 to h4 and
  `core-strong` below; Text always draws `core-strong`. Until `@stackra/tokens` ships the core roles (STA-2015), a core
  button draws as the primary and core text keeps its default colour.
- 712fb89: Spinner, ProgressBar, ProgressCircle and RouteProgress draw the brand's dot loader on web and native (STA-2017,
  figentra/brand rules §41), under the loaders' exception to ADR 0303 decision 6 (owner, 2026-11-02). Dots build the st
  tile's floors 80 ms a step with the last or leading dot in the emphasis colour (`--core`, falling back to the accent
  on the web; the tone's colour on native until STA-2015). Every prop, role, name and value stays. Reduced motion,
  from the system or the provider, shows the dots at rest. The web Spinner's props are now the span's own (HeroUI's
  `animation` and `render` are gone) and the native Spinner's the view's.

### Patch Changes

- Updated dependencies [ef62362]
  - @stackra/tokens@0.6.0
  - @stackra/icons@0.6.0
  - @stackra/shortcuts@0.6.0
  - @stackra/config@0.6.0
  - @stackra/container@0.6.0
  - @stackra/contracts@0.6.0
  - @stackra/i18n@0.6.0
  - @stackra/validation@0.6.0

## 0.5.1

### Patch Changes

- @stackra/icons@0.5.1
  - @stackra/tokens@0.5.1
  - @stackra/shortcuts@0.5.1
  - @stackra/config@0.5.1
  - @stackra/container@0.5.1
  - @stackra/contracts@0.5.1
  - @stackra/i18n@0.5.1
  - @stackra/validation@0.5.1

## 0.5.0

### Patch Changes

- d7f72d3: The `@heroui/react` peer range is `^3.2.7`, the first release with `Sheet`, which `@stackra/ui/react` imports; a consumer on
  3.2.6 failed to build with MISSING_EXPORT.
- Updated dependencies [d7f72d3]
  - @stackra/i18n@0.5.0
  - @stackra/icons@0.5.0
  - @stackra/tokens@0.5.0
  - @stackra/shortcuts@0.5.0
  - @stackra/config@0.5.0
  - @stackra/container@0.5.0
  - @stackra/contracts@0.5.0
  - @stackra/validation@0.5.0

## 0.4.0

### Minor Changes

- 149ca06: Add the `@stackra/ui/rich-text` subpath (STA-1895). The web `RichTextEditor` and its `RichTextEditorProps`,
  `RichTextContribution` and `RichTextToolbarItem` types move there from `@stackra/ui/react`, so no other entry imports
  `@tiptap/*`. Vite stubs a missing optional peer, so 0.3.0 failed a consumer build that had no TipTap installed with
  `MISSING_EXPORT` for `CharacterCount`, `Placeholder` and `EditorContent`. The `@tiptap/*` peers stay optional.
  
  ### Breaking
  
  - `RichTextEditor` and its three types are no longer exported from `@stackra/ui/react`. Change
    `import { RichTextEditor } from "@stackra/ui/react"` to `import { RichTextEditor } from "@stackra/ui/rich-text"`.
    Only an app that renders the editor needs the `@tiptap/*` peers.

### Patch Changes

- 1567384: `@stackra/ui/native` loads in an app without `@shopify/react-native-skia`, which stays an optional peer (Expo SDK 57's
  2.6.2). The Skia-backed charts, maps and the chart export reach Skia and `victory-native` through lazy `require`s the build
  keeps for Metro, and draw nothing when the app has not installed them (STA-1791).
- Updated dependencies [0b660e0]
- Updated dependencies [9c8d108]
- Updated dependencies [3c30885]
- Updated dependencies [c9cf778]
- Updated dependencies [1856ee0]
- Updated dependencies [ca7d004]
- Updated dependencies [eccdaf0]
- Updated dependencies [f8fe5a5]
- Updated dependencies [1856ee0]
- Updated dependencies [ff56870]
- Updated dependencies [e219411]
  - @stackra/validation@0.4.0
  - @stackra/contracts@0.4.0
  - @stackra/container@0.4.0
  - @stackra/icons@0.4.0
  - @stackra/tokens@0.4.0
  - @stackra/config@0.4.0
  - @stackra/i18n@0.4.0
  - @stackra/shortcuts@0.4.0

## 0.3.0

### Minor Changes

- 9ed272a: One data family (ADR 0505, breaking): nine public data components on the `useCollection` engine, `Table`,
  `DataTable`, `DataGrid`, `List`, `DataView`, `ColumnEditor`, `FilterBar`, `FilterPanel` and `SavedViews`
  (`variant` `menu`, `tabs` or `chips`). `CollectionColumn` is the one column type (`type` text, number, choice,
  date or boolean, with `isEditable`, `isReadOnly`, `isRequired`, `min`, `max` and `validate`); `CollectionFilter`
  is the one filter model (new operators `in`, `not_in`, `between`, `before`, `after`, `is_true`, `is_false`).
  `DataTable` and `DataGrid` take `collection` or the shorthand `items` and `columns`; DataGrid's `rows`, `height` and
  `frozenColumns` became `items`, `maxHeight` and a column's `pin`; Table's `sortDescriptor` became `sort[]`.
  Removed: `ColumnChooser`, `SavedViewsMenu`, `ResourceQuery`, `ResourceQueryContractProps`, `FilterState`, the ui
  `SavedView`, `DataGridColumn`, `DataGridCellType`, `DataGridOption`, `SortOption`, `FacetOption`, and the
  `query`, `onQueryChange`, `filters`, `hiddenColumns`, `groupBy`, `aggregates`, `editableColumns`, `gridColumns`,
  `onNext` and `onPrevious` props. No longer exported: `ColumnEditorPanel`, `ColumnMenu`, `CollectionFilterEditor`,
  `CollectionSortEditor`, `DataViewCards`, `DataViewBoard` and `CollectionRowPanel`.
  
  A column's `filter` sets its quick filter's editor: `placeholder` (text), `step` and `formatOptions` (number, a
  currency say), `trueLabel` and `falseLabel` (yes or no) and `isDisabled` (listed but refused). The native
  `DataTable` honours `hasColumnTools` with a `ColumnEditor` beside the filter bar.
  
  `FilterBar` takes `unappliedIds`: the conditions and groups the data source does not apply are drawn as warning
  chips, led by a warning button whose name and tooltip are the `ui` catalogue's "Not applied on the server".

### Patch Changes

- d22a5eb: The licence's copyright holder is the registered entity Figentra Technologies L.L.C. (owner decision of 2026-10-30, STA-1678);
  the MIT terms, the package names and the product names do not change.
- 895a526: <!-- Purpose: release note for `optionalRequires`. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0025; STA-1722. -->
  
  `library({ optionalRequires })` rewrites a native entry's shimmed `__require("expo-…")` of a listed optional peer back
  to a literal `require` call, so Metro sees and bundles the peer; 0.2.0's `native.mjs` called it through the
  `__require` shim, which Metro never resolves, so haptics, clipboard, pickers, video and Apple sign-in stayed off. Any
  other `require` in a chunk fails the build.
- 6484453: <!-- Purpose: release note for the ui require-shim fix: react-dom stays external and no dist may carry rolldown's __require shim. Boundary: changelog text only. Runtime: none. Governing contract: ADR 0025; STA-1722. -->
  
  `@stackra/ui` declares `react-dom` as an optional peer, so it is no longer bundled: 0.2.0 inlined CommonJS react-dom,
  whose `require("react")` became rolldown's `__require` shim and threw for every ESM consumer. `library()` in
  `@stackra/tsdown-config` now fails a build whose output calls `__require(...)`, naming the chunk and the module.
- Updated dependencies [d22a5eb]
- Updated dependencies [23e556c]
  - @stackra/config@0.3.0
  - @stackra/container@0.3.0
  - @stackra/contracts@0.3.0
  - @stackra/i18n@0.3.0
  - @stackra/icons@0.3.0
  - @stackra/tokens@0.3.0
  - @stackra/validation@0.3.0

## 0.2.0

### Patch Changes

- c4f295e: The `./native` entry exports `useGlassMaterial()` and its `GlassMaterial` type, so an app's own glass (the mobile showcase's hero tiles) makes the same Liquid Glass or solid decision as the quiet buttons.
- Updated dependencies [9085c41]
  - @stackra/contracts@0.2.0
  - @stackra/tokens@0.2.0
  - @stackra/icons@0.2.0
  - @stackra/config@0.2.0
  - @stackra/container@0.2.0
  - @stackra/i18n@0.2.0
  - @stackra/validation@0.2.0

## 0.1.0

### Minor Changes

- dfa0c6a: New package, part of the Stackra Design System (ADR 0302): one component API for the web and native apps, with the
  contracts shared, HeroUI v3 on the web and HeroUI Native with Uniwind on native. This release carries the shared
  contracts (`Size`, `Tone`, `Variant`, `ColorScheme`, `Direction`, the provider props and state), `directionOf`, and a
  `DesignSystemProvider` with `useDesignSystem` on each runtime (`./react`, `./native`): colour scheme, locale and text
  direction. The components follow.
- 9277eeb: Kiosks, lanes and gates (STA-801, ADR 0428 to 0430): `KioskSurface` and `useKiosk` (web and native) with idle reset,
  reach layout, high contrast and audio announcements; `KioskConfig` (`platform.kiosk`) and `enterKioskOnLaunch`;
  `Scale.onWeight` weight streams; the `AccessController` port with its `memory` driver, Ed25519 receipt tokens
  (`signReceiptToken`, `verifyReceiptToken`, `importReceiptPublicKey`) and `ExitGateService`; the `external` customer
  display driver over the native `StackraCustomerDisplay` module; `BASE_DEVICE_CATALOGUE` and `deviceCatalogueOf`.
  `Scale` gains an abstract `onWeight`: a custom `Scale` driver must implement it.
- 37e1aa8: Round C. gen: lazy catalogue loaders and `loadMessages(locale)` in the generated I18n (only runtime dependencies bring
  lang); event wire names stay `<module>.<name>.v<n>` and a prefixed name is refused (`event_name_prefixed`); a service
  subscribes its own topics into its inbox for local listeners; the coverage-audit refusals (`checkConventions` and
  friends). i18n: `loadMessages` with the ar-SA, ar, en fallback chain. Packages that ship `assets/lang` export
  `./assets/*`. tenancy: `belongsToTenant({ nullable: true })` compiles through `equalsOrUnset`. workflow: `ServiceAcked`
  carries `KeptRecords` (migration 0008). identity: app-approval sign-in and step-up with number matching and QR.
  filesystem: `readStream` on every disk. content: custom fields per runtime subtype (migration 0004); `ContentModule`
  exports `RevisionService`. actions: `RateLimitBudget` port sizes the area bucket. licensing: `LicenceIssuer` port with
  Keygen and memory drivers, install key signer and signed usage reports.
- 1271b88: A native app follows the phone's accessibility settings and text size (STA-1535). `@stackra/theming` adds the
  `SystemAccessibility` port (reduce motion, bold text, high contrast, font scale) with `memory`, `browser`
  (`prefers-reduced-motion`, `prefers-contrast`) and `accessibility-info` (React Native `AccessibilityInfo`) drivers,
  `DEFAULT_ACCESSIBILITY_SETTINGS`, the read-only `useAccessibility()` hook, and `ThemingConfig.maxFontScale`, an optional
  cap on the device's text size for dense screens. `@stackra/ui`'s native `DesignSystemProvider` takes `maxFontScale` and
  passes it to HeroUI Native's text and text-input scaling, which stays on.
- 9fa447e: Avatar: image, initials or icon fallback and a square shape on web and native, with `initialsOf`.
- 9fa447e: Add `Badge` with `Badge.Anchor` to `./react` (HeroUI v3) and `./native` (adapted: HeroUI Native has no badge, so it is
  drawn on its `Chip` at the web badge's sizes), with `BadgeVariant`, `BadgePlacement`, `BadgeContractProps` and
  `BadgeAnchorContractProps` in `./contracts`. A badge is a count or dot pinned to a corner of another element: its
  `placement` is named by reading direction (`top-end` is top left in Arabic), it is hidden from assistive technology
  unless it has a `label`, and it never takes a press.
- 897ef24: Add `EnvironmentBanner` (nothing in production, never dismissible), `AiMark` (an AI-capable action, an agent's change
  or AI-generated content, always labelled) and `ModeSwitch` (normal and developer display modes) on web and native,
  with `DisplayMode` and `AiMarkKind` in `./contracts`; register the `sparkles` icon; and export `./testing` with
  `FakeConfirmationProvider`.
- 9fa447e: Add `Button`, `IconButton` and `CloseButton` to `./react` (HeroUI v3) and `./native` (HeroUI Native), with
  `ButtonVariant`, `ButtonContractProps`, `IconButtonContractProps` and `CloseButtonContractProps` in `./contracts`. One
  props API on both runtimes: `variant` (the seven HeroUI variants), `size`, `isDisabled`, `isLoading`, `isFullWidth`,
  `startIcon`, `endIcon`, `label` and `onPress`; every other HeroUI prop, the native press feedback included, passes
  through. `IconButton` and `CloseButton` require a `label`. A loading button refuses presses and keeps focus on web, and
  reports `busy` with a spinner in the label colour on native, where the content also sits in a `LucideProvider`.
- 5ae6115: `useCatalogueText` moved out of the `.` entry into the shared React layer: import it from `@stackra/ui/react` or
  `@stackra/ui/native` (ADR 0004 §1, STA-926). Core no longer imports `@stackra/i18n/react`, and the oxlint disable is
  gone.
- d41fc93: The default words of the web and native components come from the `ui` catalogue through the nearest `I18nProvider`,
  falling back to English without one (STA-788). `useCatalogueText` is exported for packages that ship their own
  catalogue.
- 9fa447e: Add `Chip` and `StatusBadge` to `./react` and `./native`, with `ChipVariant`, `ChipContractProps` and
  `StatusBadgeContractProps` in `./contracts`. A chip is display only: `variant`, `tone`, `size`, `startIcon` and
  `endIcon`, drawn the same on both runtimes with no props (`secondary`, `default`, `md`), and it takes no press handler.
  `StatusBadge` is a neutral chip with a dot in the state's tone before its text, and never a live region.
- d44e69c: `DesignSystemProvider` takes a `material` prop, the glass material's mode (ADR 0320), and sets it on
  `<html data-material>`. It defaults to `solid`, so product UI is opaque; a showcase surface passes `glass`, `frosted`
  or `liquid`. Unmounting puts back what the document had.
- 9fa447e: Add the wave 3 fields to `./react` (HeroUI v3) and `./native` (HeroUI Native): `TextField`, `TextArea`, `InputGroup`,
  `SearchField`, `Select`, `ComboBox`, `TagGroup`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Label`,
  `Description`, `FieldError`, `Form`, `FormField` and `FormSection`, with their contract props and `FieldContractProps`,
  `ChoiceOption`, `SelectItem`, `TagItem` and `FormFieldBinding` in `./contracts`. Every field takes one props API on both
  runtimes: `label`, `description`, `errorMessage`, `isRequired`, `isInvalid`, `isDisabled`, `isReadOnly`, `value`,
  `defaultValue`, `onChange(value)` and `name`; the list fields take `items` or `options`. `FormField` binds a field to
  react-hook-form, which is now a required peer dependency of `@stackra/ui` because both `./react` and `./native` export
  `FormField`. The native `DesignSystemProvider` now also sets React Native's `Appearance` and lays its subtree out in a
  `flex: 1` View with the Yoga direction.
- b58ebce: Add the schema form adapters (ADR 0165 decision 2, owner decision 12): the new `./form` entry holds the
  platform-neutral engine (a zod schema's react-hook-form resolver and defaults, the schema form handle and the field
  descriptor), and each renderer declares `useSchemaForm` and `Field` on it. `Form` takes `form` (and on web `submit`)
  to bind `Field.*` by name. Web adds `CheckboxField`, `TextAreaField`, `Turnstile` (Cloudflare's widget,
  script-loaded), `Dropdown`, `Kbd`, `Stat` and the `Component<P>` class-component base; native adds `SchemaForm`,
  `Stat`, `Component`, `tabBarIcon`, and re-exports HeroUI Native's `ListGroup`, `PressableFeedback`, `useThemeColor`
  and `useToast`. `./form` depends on `@stackra/validation` and `zod`.
- 9fa447e: Add `Icon` to `./react` (on `lucide-react`) and `./native` (on `lucide-react-native`), with `IconContractProps`,
  `IconComponent`, `IconComponentProps` and `TextTone` from `./contracts` and `ICON_SIZES` from `.`. It draws any Lucide
  icon, or any component that takes `size`, `color` and `strokeWidth`, at `sm` 16, `md` 20 or `lg` 24 px and in a colour
  role of the theme; it is hidden from assistive technology unless it has a `label`, and `isMirroredInRtl` flips the icons
  that point the reading way. The native `DesignSystemProvider` now mounts a `LucideProvider` (`md`, the theme foreground),
  so `lucide-react-native` is a peer of the whole `./native` entry; `lucide-react` is an optional peer of `./react`.
- 9fa447e: Add `Link` to `./react` (HeroUI v3 `Link`) and `./native` (HeroUI Native `LinkButton`), with `LinkUnderline` and
  `LinkContractProps` in `./contracts`. A link takes `href`, `onPress`, `isDisabled`, `isExternal`, `tone`, `underline`
  (`always` by default, so a link in running text is not told apart by colour alone), `label` and `externalLabel`.
  `Link` imports no router: `./react` re-exports React Aria's `RouterProvider` for client navigation, and `./native` ships
  its own `RouterProvider` (`navigate(href)`) that `@stackra/navigation` binds to React Navigation; without one a native
  app path opens in the system browser.
- 1c29328: The native Button's secondary, tertiary and outline variants, the IconButton in those variants and the CloseButton's
  default draw on Liquid Glass on iOS 26 and later (ADR 0319): a regular, interactive `GlassView` in the colour scheme.
  Everywhere else they keep HeroUI Native's solid look: Android, earlier iOS, a disabled button, and while reduced
  transparency or darker system colours is on (solid until those settings answer, so glass never flashes). Primary,
  ghost and danger stay solid, and a caller's own `background` still wins. `expo-glass-effect` joins the native entry's
  optional peers. There is no blur fallback, so `expo-blur` is not needed; without it, HeroUI Native's optional blur
  overlay for Dialog and BottomSheet falls back to its default overlay.
- 57f55b7: New `Reveal` (ADR 0329): its child fades in and rises into place on the theme's `reveal` step, delayed by `index`
  stagger steps; Motion on the web, a Reanimated entering animation on native. It is still under reduced motion and with
  `isAnimated={false}`. `List` now reveals its rows inside its surface on both platforms; `isAnimated={false}` turns that
  off. The web entry takes `motion` as a peer dependency.
- 2e21e6a: Ship the `ui` catalogue in the seven languages (ar, en, fr, de, es, it, nl) under `assets/lang` (STA-788, ADR 0403).
- 9fa447e: Skeleton and SkeletonGroup on web and native; the web theme stops skeleton motion under reduced motion and sweeps from the inline-start side in right-to-left.
- 9fa447e: Spinner on web and native.
- 9fa447e: Add `Surface`, `Card` and `Separator` to `./react` (HeroUI v3) and `./native` (HeroUI Native), with `SurfaceVariant`,
  `SeparatorVariant`, `Orientation` and the four props contracts in `./contracts`. `variant` is the surface level on
  `Surface` and `Card` and the colour level on `Separator`; `Card` has the parts `Header`, `Title`, `Description`,
  `Content` (HeroUI Native's `Body`) and `Footer`, and `Card.Title` takes a heading `level` (default 3). Every other
  HeroUI prop passes through. On native, `Separator` paints its level with the theme colour and HeroUI Native's own
  `thin` and `thick` variants are not part of the type.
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
- e193feb: `@stackra/ui/contracts` stops redefining the shared enums (STA-1383). Breaking:
  
  - `Tone` is removed; use the one `Tone` of `@stackra/contracts` (same five codes). It is an `Enum.of` value, so iterate
    it with `Enum.values(Tone)` instead of `Tone.map`.
  - `ErrorKind` is renamed `ErrorStateKind` (the four kinds an `ErrorState` shows; `@stackra/errors`' `ErrorKind` is the
    ten refusal kinds).
  - `SortDirection` is renamed `AriaSortDirection` (`ascending`, `descending`, the `aria-sort` spelling; contracts'
    `SortDirection` is the `asc`/`desc` wire code).
  
  `@stackra/ui` now depends on `@stackra/contracts`.
- 65da65c: Add the wave 4 overlays, menus, messages and progress indicators to `./react` (HeroUI v3) and `./native` (HeroUI
  Native), with their contract props in `./contracts`: `Modal` and `Drawer` (one root with `Header`, `Title`, `Body`,
  `Footer` and `Close` parts), `AlertDialog`, `ConfirmationProvider` with `useConfirmation`, `LeaveConfirmation`, `Menu`,
  `ActionMenu`, `Popover`, `Tooltip`, `Alert`, `toast` with `ToastProvider`, `ProgressBar` and `ProgressCircle`. Every
  overlay takes `isOpen`, `defaultOpen`, `onOpenChange`, `isDismissable` and `isKeyboardDismissDisabled` where they apply,
  anchored ones take a reading-direction `placement` and `align`, and messages take `tone` and `icon` and announce by
  tone. The kit now registers the `ellipsis` icon and the four tone icons itself. `react-native-reanimated` is a new
  optional peer dependency, needed by the native progress indicators.
- 65da65c: Add the wave 5 data primitives to `./react` (HeroUI v3) and `./native` (HeroUI Native, adapted where it has none), with
  their contract props in `./contracts`: `Table`, `List` with `ListItem`, `PropertyList`, `Tabs`, `Accordion`,
  `CursorPagination`, `Breadcrumbs`, `EmptyState`, `ErrorState` and `PageSkeleton`. Collections take `items` with string
  ids, report a selection as a list of ids, a sort as a column and a direction, and ask for more through `onLoadMore`.
  The state components carry no copy of their own. The kit now registers the `chevron-left` and `chevron-right` icons
  itself, and on native the `check` icon too.
- 69e90f1: Wave 6: the shared shell contracts of `@stackra/ui` (navigation item, landmark, bar slots, title block and layout
  breakpoint) and the new `@stackra/navigation` package that holds the router bindings (ADR 0317).
  
  `@stackra/ui` adds `AppShell`, `Sidebar`, `NavigationList`, `AppHeader`, `PageHeader`, `Section`,
  `SingleColumnLayout`, `TwoColumnLayout`, `Screen` and `NavigationHeader` for web and native, and the native `TabBar`,
  with their contracts.
  
  `@stackra/navigation` adds `./contracts`, `./react` (React Router 7) and `./native` (React Navigation 7): `RouteOverlay`
  with `useRouteOverlay`, the router providers that fill the kit's link seam, and `RouteLeaveConfirmation`.
- 3f2898c: Wave 7 on native (ADR 0318): `NumberField` on a text input and two steppers, reading and writing numbers with
  `@internationalized/number` as the web field does; `DateField` and `DatePicker` on `@expo/ui`'s platform picker
  (Android's dialog, iOS's calendar in a dialog), a day kept at local noon so it never moves with the time zone;
  `EntityPicker` in an inset sheet with a search and a bounded list; and `DataTable`, `BulkActionBar` and `FilterBar`.
  The native `DataTable` takes `scrollEnabled={false}` to lay its rows out inside a page's own `ScrollView`.
  `@internationalized/number` joins the native entry's optional peers.
- 69e90f1: Wave 7 foundation: the shared resource index contracts (query, filters, actions, select all matching), the number and date value props, the query helpers, and `@internationalized/date` and `@expo/ui` as peers.
  
  Wave 7 on the web: `DataTable` with `BulkActionBar`, `FilterBar`, `EntityPicker`, `NumberField`, `DateField` and `DatePicker`, with their contracts (ADR 0318). The native forms follow in a later release.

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
- abb1d69: Lint: rule-gap B-4 (stackra-232, owner D11). `@stackra/oxlint-config` turns on
  `typescript/method-signature-style` with `"property"` at `error`. A method signature in an interface or type literal is
  checked bivariantly even under `strictFunctionTypes`, so a driver could accept a narrower argument than its port
  promises. Every port, type and augmentation in the packages listed now spells its members as properties
  (`find: (id: string) => Promise<T>`), which TypeScript checks strictly.
  
  No runtime change. The type surface is stricter: an implementation, fake or object literal whose parameter is narrower
  than the port's now fails to typecheck, as it always should have. Module augmentations (`Matchers<R>`, `Blueprint`,
  `TestingModuleBuilder`, `TestingApp`) use the same property form.
- d8ea8c2: Rule-gap B-6 and B-8 (stackra-233): `eqeqeq` (smart), and on `.tsx` `no-param-reassign` with props,
  `react/display-name`, `react/only-export-components` and `react/jsx-no-literals` at error; the React text and naming
  rules are off in tests, stories and e2e. `jsx-a11y/prefer-tag-over-role` is decided off.
  
  `@stackra/ui`: no behaviour change. Label defaults are new consts instead of reassigned props; the web and native
  `Field` parts and the native glass layer moved to their own files so each hot-reloads; the `Field` table and every
  export keep their names and shapes.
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
- f04fec9: Make every declaration emit self-contained (TS2883, STA-1220): explicit types on `TierMultiplierExtension`'s base,
  `Dropdown`, the observability stack functions, `JOB_TYPES` and `SCHEDULED_JOBS`, and the type `PassBase` exported from
  `@stackra/integrations` so a consumer's `extends Pass({ key })` class can be declared.
- 3f2898c: Two fixes for Hermes, the React Native engine:
  
  - **FilterBar no longer crashes on native.** Hermes has no `Intl.ListFormat`, and the FilterBar called it to name
    the one or two chosen options in a chip. Where it is missing, the chip now joins those labels with commas.
  - **`directionOf` reads Arabic and other right-to-left locales correctly on native.** It used `Intl.Locale`, which
    Hermes also lacks. Where it is missing, it reads the locale tag's script, or else its language.
- 69e90f1: Keyboard and accessibility fixes found by the first end-to-end run of waves 6 and 7:
  
  - `Table` walks its cells with the arrow keys and lands on a cell's link or button, so a `DataTable` row menu is reachable from the keyboard. HeroUI's "tab" navigation left it out of reach.
  - `RadioGroup` reads an empty `value` or `defaultValue` as "nothing chosen", so the group keeps a Tab stop.
  - `DatePicker` shows narrow weekday names, so the Arabic calendar fits its grid.
  - `NavigationList` draws the current entry's bar as an element, so its text's contrast can be measured.
  - `EntityPicker` draws one remove button per tag.
  - `RouteOverlay` gives focus back to its opener after Escape closes it.
- Updated dependencies [ae3d280]
- Updated dependencies [2787c1e]
- Updated dependencies [a1fd4d6]
- Updated dependencies [e7a388a]
- Updated dependencies [e0f2fc8]
- Updated dependencies [1a7597c]
- Updated dependencies [2787c1e]
- Updated dependencies [ae3d280]
- Updated dependencies [703b40e]
- Updated dependencies [2787c1e]
- Updated dependencies [f7a2d36]
- Updated dependencies [a656add]
- Updated dependencies [dfa0c6a]
- Updated dependencies [e1dde33]
- Updated dependencies [6d04650]
- Updated dependencies [2787c1e]
- Updated dependencies [d9d5187]
- Updated dependencies [fd1a986]
- Updated dependencies [9fa447e]
- Updated dependencies [038966e]
- Updated dependencies [0a7eaf1]
- Updated dependencies [abb1d69]
- Updated dependencies [a3d23d9]
- Updated dependencies [65f5ac1]
- Updated dependencies [396e384]
- Updated dependencies [57f55b7]
- Updated dependencies [914465a]
- Updated dependencies [59ac846]
- Updated dependencies [a681685]
- Updated dependencies [187afe3]
- Updated dependencies [c34bf79]
- Updated dependencies [02ceb7e]
- Updated dependencies [8c7a376]
- Updated dependencies [2612a7e]
- Updated dependencies [150fa18]
- Updated dependencies [150fa18]
- Updated dependencies [37e1aa8]
- Updated dependencies [2babf37]
- Updated dependencies [e756399]
- Updated dependencies [e99b97a]
- Updated dependencies [d44e69c]
- Updated dependencies [5c23791]
- Updated dependencies [12fe727]
- Updated dependencies [d82cd1a]
- Updated dependencies [3a7615d]
- Updated dependencies [3f61d95]
- Updated dependencies [9fa447e]
- Updated dependencies [9fa447e]
- Updated dependencies [8a1be69]
- Updated dependencies [a435dfd]
- Updated dependencies [fc44d7a]
- Updated dependencies [f7a2d36]
- Updated dependencies [2787c1e]
- Updated dependencies [d19a3d5]
  - @stackra/config@0.1.0
  - @stackra/container@0.1.0
  - @stackra/contracts@0.1.0
  - @stackra/tokens@0.1.0
  - @stackra/i18n@0.1.0
  - @stackra/icons@0.1.0
  - @stackra/validation@0.1.0

Written by Changesets on release; never edited by hand.
