<!--
Stackra file contract:
Purpose: where the first-party code of @stackra/stackra-console came from (ADR 0291, rule 4 of
         .agents/rules/third-party-sources.md: one line per source repository and commit).
Boundary: provenance only; the per-file list is the A50 provenance record kept with the 0.34.0 work.
Runtime: docs
Governing contract: ADR 0291; ADR 0024 (MIT with exclusions); owner decision D2 of 2026-12-04.
-->

# Origin

- `figentra/os` at `b342faa2f580ab642d866fbb308bbc3e9d9ad9ee`, `apps/console` (`@figentra/os-console` 3.0.1): the
  generic shell files (boot, build and dev plugins, presets, import map, layout, types, service worker) were ported
  into this MIT package on 2026-12-04 by the owner's decision D2 (Figentra owns both repositories). Nothing with a
  third-party licence notice and no paid component was ported; the OS licence, its favicon and its app definition
  were not.
