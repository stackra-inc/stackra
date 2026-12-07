<!--
Stackra file contract:
Purpose: where the first-party code of @stackra/stackra-mobile came from (ADR 0291, rule 4 of
         .agents/rules/third-party-sources.md: one line per source repository and commit).
Boundary: provenance only.
Runtime: docs
Governing contract: ADR 0291; ADR 0024 (MIT with exclusions).
-->

# Origin

- `stackra-inc/stackra` (this repository), `tools/scaffold/templates/apps/mobile`: the Babel and Metro configs, the
  global stylesheet, the Expo ambient types and the icon and splash images were taken from core's own `app:mobile`
  scaffold template on 2026-12-08. The shell's boot, screen registry, capability catalogue and chrome were written
  here. Nothing was copied from `figentra/os` (`os/mobile@3`), and nothing with a third-party licence notice or a
  paid component is included.
