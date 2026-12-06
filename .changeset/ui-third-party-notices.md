---
"@stackra/ui": patch
---

The `@stackra/ui` tarball now carries `THIRD_PARTY_NOTICES.md`, the MIT licence and provenance of the chart code
ported from shadcn/ui (the tooltip, legend, centre label, pie figure and the area, bar, line, radar and radial bar
charts). Before, the notices lived only at the repository root, which npm never packs, so an installed copy shipped
the ported code without the licence text it requires. The headers of those files now name their upstream commit on
real comment lines instead of a literal `\n`, and the legend's header names its port as well.
