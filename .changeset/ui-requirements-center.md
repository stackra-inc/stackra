---
"@stackra/ui": minor
---

Requirements Center parts for web and native (STA-3735, ADR 0545): what a member needs to publish its own branded app
to the App Store and Google Play. `RequirementsCenter` switches between the stores, shows the chosen store's
`RequirementsChecklist` (the store's readiness, then each requirement with its status, "Required" chip, next step,
what blocks it and the usual wait) and opens the pressed requirement's `RequirementStepsDrawer` (a sheet on native):
the numbered steps with their links, the documents needed, the usual wait, the last automatic check, the
`RequirementAttestForm` for an attested requirement (a confirmation, a text or a checked URL) and only the actions its
state allows (Start, I am waiting on the store, Run check, Mark as done), one of them the main action, plus a
`ContactSupportButton` that sends a message and names the conversation it opened. `RequirementStatusChip` shows a
state with an icon and a word. Every action is a promise the host passes; the parts show it pending and a failure in
the catalogue's words, never the server's text. The four states (loading, empty, error with a retry, ready) are drawn.
New contract types (`RequirementItem`, `RequirementsStoreChecklist`, `LocalizedText`, `RequirementActions` and the
props contracts, with the `RequirementStore`, `RequirementStatus`, `RequirementCheckKind`, `RequirementAnswerKind` and
`RequirementActionKind` values), the core helpers `localizedTextOf`, `requirementActionsOf` and `isRequirementUrl`,
four newly registered icons (`circle-dashed`, `circle-dot`, `hourglass`, `message-circle`) and new words under
`ui::requirements` in all seven locales.
