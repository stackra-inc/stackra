---
"@stackra/tokens": minor
"@stackra/ui": minor
---

The surface ladder and the feedback family are theme defaults (STA-3748). Every theme's web and native stylesheet now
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
