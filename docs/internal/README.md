# Internal docs

<!--
Stackra file contract:
Purpose: the index of the maintainers' pages that are not published on the docs site: the operations runbooks, the
         roadmap and the agent setup of this repository.
Boundary: this folder only. Gen never reads it (the docs site builds from apps/docs/src), so nothing here reaches
          docs.stackra.figentra.com. Customer and contributor pages stay in apps/docs/src/docs.
Runtime: none
Governing contract: ADR 0002 (2026-10-27 amendment: the docs source layout); ADR 0514; launch checklist item A29
                    (split customer docs from internal pages).
-->

These pages are for the people who run Stackra itself: its CI, its releases, its secrets, its test boxes and its
agent setup. They are not part of the docs site. The site builds only from `apps/docs/src`, so a page in this folder
is never published there.

The folder is still part of this repository, so anyone who can read the repository can read it. Keep secret values
out of it, as everywhere else.

| Path                         | Holds                                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| [`runbooks/`](runbooks)      | the maintainers' runbooks: setup, secrets, CI, release, deploys, monitoring, test boxes, ... |
| [`roadmap.mdx`](roadmap.mdx) | the delivery plan                                                                            |
| [`agents/`](agents)          | how AI agents work in this repository: the roster, hooks, skills and sessions                |

## Rules

- A page moves here when only maintainers need it. A page a customer or a contributor needs stays in
  `apps/docs/src/docs` and is listed in `apps/docs/src/config/docs.config.ts`.
- The old site paths of these pages (`/runbooks/ci`, `/roadmap`, `/agents/...`) redirect here, through `redirects` in
  `apps/docs/src/config/docs.config.ts`, so old links keep working.
- A link between two pages here is a relative file link (`ci.mdx`). A link to a published page is a full docs URL
  (`https://docs.stackra.figentra.com/adr/...`).
- The pages keep their MDX components (`<Note>`, `<Steps>`): GitHub shows them as plain text.
- The docs test `apps/docs/scripts/audience` fails when a page from this folder comes back to the site, loses its
  redirect, or is linked from a published page by its old site path.
