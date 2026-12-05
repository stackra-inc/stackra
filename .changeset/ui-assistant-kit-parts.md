---
"@stackra/ui": minor
---

The assistant kit's generic parts on the web (ADR 0538 decision 44): `ToolCallCard` (a tool call the assistant made,
its state in words and its input and result behind Details), `ScopeLine` (what an answer checked, did not check and
changed), `PlanView` (a plan's steps, where each stands and how many are done), `CitationMarker` (a source's number,
linked) and `NoSourceMarker` (a line that cites no source), with their contracts, `ToolCallStatus`, `PlanStepState`
and `PlanStep`. The `ApprovalCard` contract gains `onChange` (a change with a note, offered only when passed),
`expiresAt` (the minutes left, then the expired state with no button) and `undoable`. `TextArea` takes an opt-in `dir`
(`auto`, `ltr` or `rtl`) for its text; left out, it keeps the page's direction as before. Their words ship in all seven languages.
