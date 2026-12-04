---
"@stackra/runway": minor
---

Runway reads a Stackra line's surface (A50, ADR 0441 and 0481 as amended on 2026-12-04): `surfaces.<s>.delivery`
(`edge`, the default, or `static`) in the root runway schema and its JSON copies, any other value refused.
`checkoutLine` checks a `stackra/*` line out of `@stackra` whatever scope the product's lines use, and takes an exact
`version` to fetch instead of the highest release of the major, refusing one off the line or not released.
