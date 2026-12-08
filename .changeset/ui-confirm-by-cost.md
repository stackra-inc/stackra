---
"@stackra/ui": minor
---

Confirm by cost (STA-3049): an action declares what a mistake would cost and the cost picks how the person confirms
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
