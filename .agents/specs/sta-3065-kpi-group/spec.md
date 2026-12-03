# Feature Specification: a KPI band wraps when its figures do not fit, and its contract says so

**Feature Branch**: `figentra/sta-3065-kpi-group`

**Created**: 2026-12-03

**Status**: Implementing <!-- Draft → Clarified → Planned → Tasked → Implementing → Done, or Abandoned / Superseded (OR12). spec-gate refuses a status ahead of its artifacts; append every change to Status history -->

**Tier**: feature

**Approver**: leader <!-- the product decision is the owner's (STA-3119, 2026-12-03); this stop checks that the spec and plan carry it out -->

**Linear**: STA-3065

**Linear project**: none

**Clarifications status**: complete

**Analyze**: —

**Input**: STA-3065: a long money figure such as `AED 4,106,489.85` ran past its `KpiGroup` tile and under the next
one. Commit b7d2e4a9e on this branch fixed it: each tile in a band declares the width its figure needs, and the band
wraps when those widths do not fit in one row. That departed from ADR 0307 decision 18 ("a Band (Kpi, KpiGroup and
Progress, one row)"). The owner decided on 2026-12-03 (STA-3119, option 1) to accept the wrap and amend the ADR: "A
Band is one row when the figures fit. When they do not, it wraps, and no figure is ever cut. Native already wraps into
two columns." STA-3119's "Done when" asks that ADR 0307 and the contract comment of `KpiGroup` say what the code does,
and that the contract comment have a spec, because it is under `src/contracts/` (ADR 0502 decision 2).

## Impact _(mandatory, answer every line before /flow-clarify completes)_

- **Apps touched**: apps/docs (the ADR 0307 Note)
- **Services touched**: none
- **Packages touched**: packages/design-system/ui (`KpiGroup`, `Kpi`, `Stat`, `useFigure`, `figureOf`; the
  `KpiGroupContractProps` comment)
- **Public contract change**: none in shape. The doc comment of `KpiGroupContractProps` changes; no type, prop or
  export changes.
- **Cross-service events**: none
- **Tenancy and data**: none
- **Security and privacy**: none
- **Secrets**: none
- **ADR needed**: no new ADR. ADR 0307 decision 18 is amended by a dated Note (owner, STA-3119).
- **New dependencies**: none
- **Deploy modes**: same in all three
- **Licence tier**: free (MIT, this repo)
- **UI surfaces**: the `KpiGroup` band on web; native is unchanged
- **Docs to update**: ADR 0307 (a Note), `.changeset/ui-kpi-group-wrap.md`
- **Lane**: full (a UI surface and a file under `src/contracts/`)
- **Change risk**: R2 (a UI surface; a public contract file's comment)

## Discovery _(mandatory, before the requirements)_

- **Current behaviour**: on web, a band is a wrapping row. Each `Stat` or `Kpi` in it reads `KpiBandContext` and
  declares a minimum width, the widest unbreakable piece of its figure at 1rem and at least 3.25rem. Below the card's
  36rem a tile is half the row; from 36rem the tiles share one row while their minimum widths fit, and the row wraps
  to fewer tiles when they do not. A figure steps down in size, breaks only at the space after its currency, and is
  never ellipsed (SRC-001). On native a band is two to a row and wraps (SRC-002). The contract comment still says "a
  band of KPIs in one row with dividers (web)" (SRC-003), and the web `KpiGroup` comment and one e2e comment still
  say the owner must decide (SRC-001, SRC-006).
- **Topology**: `packages/design-system/ui/src/react/kpi-group/`, `react/kpi/`, `react/stat/`,
  `core/functions/figure-of.function.ts`, `contracts/types/kpi-group-contract-props.type.ts`;
  `apps/docs/src/docs/adr/0307-…mdx` (SRC-001, SRC-003, SRC-004).
- **Dependencies**: none. The package e2e checks stay `test.fixme` until the e2e harness loads a stylesheet
  (STA-3110).
- **Ownership**: the design-system package; the Band rule is the owner's (STA-3119).
- **Constraints already decided**: ADR 0302 decision 3 (one API on web and native), ADR 0307 decision 18 as amended
  on 2026-12-03, ADR 0502 decision 2 (a `src/contracts/` change is at least feature) (SRC-004, SRC-005, SRC-007).

### Sources

- **SRC-001** (FR-001 to FR-003): commit b7d2e4a9e: `react/kpi-group/kpi-group.tsx` (the wrapping row, `TILE`,
  `KpiBandContext`), `react/stat/stat.tsx` (`BAND_FIGURE`, the `min-w` of a tile), `react/kpi/kpi.tsx`,
  `react/stat/use-figure.ts`, `core/functions/figure-of.function.ts` (the one breakable space)
- **SRC-002** (FR-004): `packages/design-system/ui/src/native/kpi-group/kpi-group.tsx`: `w-1/2`, `flex-row flex-wrap`
- **SRC-003** (FR-004): `packages/design-system/ui/src/contracts/types/kpi-group-contract-props.type.ts`: "a band of
  KPIs in one row with dividers (web) or a two-column grid that wraps (native)"
- **SRC-004** (FR-001, FR-002, FR-005): ADR 0307 decision 18 ("Kpi, KpiGroup and Progress, one row") and its Note of
  2026-12-03
- **SRC-005** (FR-001 to FR-005): Linear STA-3119, the owner's decision of 2026-12-03 (option 1) and its "Done when"
- **SRC-006** (FR-005): `react/kpi-group/__tests__/kpi-group.e2e.test.ts` (the comment "awaits the owner")
- **SRC-007** (FR-004): ADR 0502 decision 2; `.agents/skills/docs-adr/SKILL.md` step 4 (an amendment is a Note; an
  Accepted ADR's body is not edited)

## Glossary _(full lane)_

- **Band**: the place type of ADR 0307 decision 18 that `KpiGroup` draws.
- **Tile**: one `Stat` or `Kpi` in a band.
- **Figure**: the headline value a tile shows.
- **Minimum width**: the width a tile declares in a band: its figure's widest unbreakable piece at 1rem, and at least
  3.25rem.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Every figure in a band is whole (Priority: P1)

A dashboard shows a band of money KPIs. When the figures fit, they are one row; when they do not, the band wraps, and
every figure is read in full.

**Why this priority**: a cut or split figure misstates money.

**Independent Test**: `kpi.test.tsx`, `stat.test.tsx`, `figure-of.function.test.ts`, and `kpi-group.e2e.test.ts` once
STA-3110 lands.

**Acceptance Scenarios**:

1. **Given** three bands at a 768px page, **When** the page renders, **Then** each band is one row.
2. **Given** six tiles of `AED 4,106,489.85` in a 720px band, **When** it renders, **Then** it is a row of five and a
   row of one, every figure whole.

### User Story 2 - The contract says what the band does (Priority: P2)

A developer reads `KpiGroupContractProps` and learns the band's real behaviour on web and native.

**Why this priority**: the contract is what other runtimes and readers trust.

**Independent Test**: read the comment against ADR 0307's Note of 2026-12-03.

**Acceptance Scenarios**:

1. **Given** the contract file, **When** it is read, **Then** it says one row when the tiles fit, further rows when
   they do not, and two to a row on native, and names ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119).

### Edge Cases

- **EC-01**: a figure at 1rem wider than the band itself (a 10.5em figure at a 32px root font in a 342px band): the
  tile's minimum width overrides `max-w-full`, the tile runs past the band, and the band's sideways clip hides digits
  at its end edge. This spec does not fix it (Out of scope).
- **EC-02**: a font other than Geist: the declared widths are estimates for Geist, so a figure can be wider than its
  room.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: WHILE the tiles of a web band fit side by side at their minimum widths, from the card's 36rem, THE band
  SHALL be one row. Sources: SRC-001, SRC-004
- **FR-002**: WHEN the tiles' minimum widths add up to more than the band THE band SHALL wrap onto further rows, with
  fewer tiles to a row. Sources: SRC-001, SRC-004
- **FR-003**: THE tile in a band SHALL show its figure with no ellipsis, no break inside an amount and no part out of
  view, breaking only at the space between a currency and its amount, except in EC-01. Sources: SRC-001
- **FR-004**: THE doc comment of `KpiGroupContractProps` SHALL state FR-001 and FR-002 for web and the two-to-a-row
  wrap for native, and SHALL name ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119). Sources: SRC-002, SRC-003,
  SRC-005, SRC-007
- **FR-005**: THE ADR 0307 page, the web `KpiGroup` file comment, the band e2e test comment and the changeset SHALL
  state the amended Band and SHALL NOT say that the owner has still to decide. Sources: SRC-004, SRC-005, SRC-006

### Non-functional Requirements

- **NFR-001**: THE change SHALL leave the rendered output of `Stat`, `Kpi` and `KpiGroup` as commit b7d2e4a9e has it:
  the remaining edits are comments only. Sources: SRC-001

## Acceptance criteria _(mandatory for a tiered spec, ADR 0502)_

- **AC-001**: WHEN three bands render at a 768px page THE bands SHALL each be one row.
- **AC-002**: WHEN six tiles of `AED 4,106,489.85` render in a 720px band THE band SHALL be a row of five and a row of
  one, with every figure whole.
- **AC-003**: WHEN a figure in a band is set at 1.25rem or less THE line SHALL break only at the space after its
  currency.
- **AC-004**: THE doc comment of `KpiGroupContractProps` SHALL say one row when the tiles fit, further rows when they
  do not, two to a row on native, and name ADR 0307 decision 18 as amended on 2026-12-03 (STA-3119).
- **AC-005**: THE ADR 0307 page SHALL carry a Note dated 2026-12-03 (STA-3119, owner) amending decision 18, and no
  file in this change SHALL say that the owner has still to decide.

## Success Criteria _(mandatory)_

- **SC-001**: the `Kpi`, `Stat` and `figureOf` unit tests pass on the box — verified by: unit
- **SC-002**: AC-001 and AC-002 hold in `kpi-group.e2e.test.ts` once STA-3110 lifts its `test.fixme` — verified by:
  e2e
- **SC-003**: `git grep -i "owner must"` finds no line about the Band in `packages/design-system/ui` or the changeset,
  and the contract comment matches the ADR Note — verified by: manual

## Out of scope

- EC-01, the figure wider than the band itself. It needs its own issue.
- Any change to native `KpiGroup`, which already wraps into two columns.
- Editing decision 18's own text: an Accepted ADR's body is not edited; the Note amends it (SRC-007).

## Assumptions

- The owner's STA-3119 decision covers the whole Band, web and native, as its words say.

## Open questions

None.

## Amendments

None.

## Status history

- 2026-12-03 · — → Draft · Claude (STA-3065 session) · created from the branch's diff and STA-3119
- 2026-12-03 · Draft → Clarified · Claude (STA-3065 session) · clarifications complete; the Band rule is the owner's
  decision of 2026-12-03 (STA-3119)
- 2026-12-03 · Clarified → Planned · Claude (STA-3065 session) · plan.md; Approved by owner 2026-12-03 (the owner in chat:
  "approved both specs"; it stands for the leader stop the Approver field names, and the gate does not compare the
  two)
- 2026-12-03 · Planned → Tasked · Claude (STA-3065 session) · tasks.md; T001 and T002 were built before the spec
- 2026-12-03 · Tasked → Implementing · Claude (STA-3065 session) · T003 to T006 done (comments only; the SC-003 grep
  finds nothing); T007, the checkpoint `pnpm verify` with the unit tests, runs later on the box (label `needs-testing`)
- 2026-12-03 · Implementing · Claude (STA-3065 session) · T008 done: `@covers` tags on the figure unit tests and a
  records test for FR-004 and FR-005 (no change of status); the tests and T007 run on the box
