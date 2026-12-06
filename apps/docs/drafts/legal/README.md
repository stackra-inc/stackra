<!--
Stackra file contract:
Purpose: the index of the legal and support page drafts: what each draft is, why they sit outside src/, and the
         steps that publish one after the owner and a lawyer approve it.
Boundary: drafts only. Nothing in this folder is published: gen reads apps/docs/src/ only, so these pages never reach
          the docs site until they move into src/docs/legal/ and get a navigation entry.
Runtime: none
Governing contract: launch checklist 2026-12-06 items A31, A37, A38 and B17; ADR 0024; ADR 0074; ADR 0189; STA-1576.
-->

# Legal and support drafts

These pages are drafts for owner and lawyer review. They are not published and they are not legal advice.

The docs build reads `apps/docs/src/` only, so a page in this folder never reaches the docs site. That is the
"excluded until approved" rule. The docs build has no draft flag, and every page under `src/docs/` must be in the
navigation, so the drafts live here instead.

## The drafts

| File                           | Page                                                   | Checklist item |
| ------------------------------ | ------------------------------------------------------ | -------------- |
| `privacy.mdx`                  | Privacy notice, with the no-telemetry statement        | A37, B17       |
| `terms.mdx`                    | Terms of use for the docs site, registry and community | A37, B17       |
| `acceptable-use.mdx`           | Acceptable use policy                                  | A37, B17       |
| `support-terms.mdx`            | Support terms: community and paid                      | A37, B17       |
| `vulnerability-disclosure.mdx` | Vulnerability disclosure policy                        | A31, B17       |
| `pro-licence-summary.mdx`      | Pro licence summary, early access by agreement         | A38, B16, B17  |

Every draft starts with a review checklist. Every open decision is a `[PLACEHOLDER: ...]` marker. The legal entity is
named as in `LICENSE`: Figentra Technologies L.L.C.

## How to publish a draft

1. The owner and a lawyer work through the page's review checklist and replace every `[PLACEHOLDER: ...]` marker.
2. Delete the draft notice and the review checklist from the page.
3. Move the file to `apps/docs/src/docs/legal/` (create the folder the first time).
4. Add `"legal/<name>"` to a group of `apps/docs/src/config/docs.config.ts`, for example a "Legal" group in the
   "For customers" tab, and add a redirect such as `/privacy` to `/legal/privacy` if a short path is wanted.
5. Link the page from `customers/support.mdx`, `customers/security.mdx` and `SECURITY.md` where they name it.
6. Update `__tests__/legal-drafts.test.ts`: drop the published page from the draft list.

The test in `__tests__/legal-drafts.test.ts` fails if a draft loses its checklist, its draft notice or its
placeholders, if the entity name drifts, if the Pro summary loses "early access by agreement", if the
privacy notice loses its no-telemetry statement, or if a draft is listed in the docs navigation while it is still here.
