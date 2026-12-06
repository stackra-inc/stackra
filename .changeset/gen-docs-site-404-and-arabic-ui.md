---
"@stackra/gen": patch
---

Generated Fumadocs docs sites: the 404 page now hydrates as itself. It is rendered by the page route for `/404` (no
route of its own), so at an unknown path, where the Worker serves `404.html`, the client matches the same route and
reuses its prerendered data instead of replacing the page with the "Something went wrong" error screen (React error
#418) and losing its `<title>`. A multi-language site keeps the 404 page in its default locale at every path. The
Arabic interface strings in `DOCS_LOCALE_UI` are keyed as Fumadocs 16 looks them up (`Search(search trigger)`,
`On this page(table of contents)`, …), so Arabic pages show Arabic labels; the list now covers the search dialog,
sidebar, theme and language switches, copy buttons, image viewer, page actions and type table.
