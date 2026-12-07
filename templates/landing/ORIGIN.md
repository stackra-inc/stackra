<!--
Stackra file contract:
Purpose: where the first-party code of @stackra/stackra-landing came from (ADR 0291, rule 4 of
         .agents/rules/third-party-sources.md: one line per source repository and commit).
Boundary: provenance only.
Runtime: docs
Governing contract: ADR 0291; ADR 0024 (MIT with exclusions); owner decision D2 of 2026-12-04.
-->

# Origin

- `stackra-inc/stackra` (this repository), `templates/console` (`@stackra/stackra-console` 0.35.0): the boot (the
  startup record), the build and dev plugins, the stylesheet and the line's tests were copied and adapted on
  2026-12-08 (STA-3668). Same licence (MIT).
- `figentra/os`, `apps/landing` (`@figentra/os-landing`): the shape only (a page document the edge writes as
  `#stackra-document`, the experience renderer in a container, the shared experience entries). No file was copied;
  the OS licence, its blocks and its favicon were not. Figentra owns both repositories (owner decision D2 of
  2026-12-04 covers porting generic shell code into Stackra).
