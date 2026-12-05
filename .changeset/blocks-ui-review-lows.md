---
"@stackra/blocks": minor
"@stackra/ui": minor
---

Review fixes. `AnswerForm` keeps the model's form id off the DOM (a page-unique id, the model's in `data-form`);
`AnswerTable` keeps row ids apart from an `id` column; `AnswerBlocks` registers the catalogue inside its error
boundary, so a failed registration costs one answer, not the widget; the launcher names the panel in `aria-controls`
only while it is open. In `@stackra/ui`, `CitationMarker` links only an `https:` URL or an app path (`isSafeHref`),
and `ApprovalCard` and `ScopeLine` key repeated lines uniquely (`uniqueKeys`).
