# Implementation Plan: a KPI band wraps when its figures do not fit, and its contract says so

**Spec**: `.agents/specs/sta-3065-kpi-group/spec.md` · **Linear**: STA-3065 · **Date**: 2026-12-03

**Input**: Feature specification from `.agents/specs/sta-3065-kpi-group/spec.md`

## Summary

The band's behaviour is built (commit b7d2e4a9e). The ADR 0307 Note and the changeset are written in the same change as
this spec, because neither is under a plan-gated path. What is left waits for the Planned approval: the doc comment of
`KpiGroupContractProps` (a `src/contracts/` file), and two comments that still say the owner must decide: the web
`KpiGroup` file comment and one comment in the band e2e test. No rendered output changes.

## Technical Context

- **Language**: TypeScript (ESM), React 19, Tailwind v4 container queries
- **Members**: `packages/design-system/ui`, `apps/docs`
- **Testing**: vitest in `src/**/__tests__/` (ADR 0022); Playwright e2e behind STA-3110
- **Storage**: none
- **Runtime target**: browser (web band); react-native (unchanged)

## Constitution Check

| Law                                   | Result | Note                                       |
| ------------------------------------- | ------ | ------------------------------------------ |
| Boundaries (tier direction, ADR 0003) | PASS   | no new import                              |
| Secrets (ADR 0009)                    | N/A    | no secret is read or written               |
| Security                              | N/A    | layout and comments only                   |
| HTTP and events                       | N/A    | no endpoint or event                       |
| Tenancy                               | N/A    | no data                                    |
| Delegation                            | PASS   | one session, one branch                    |
| Not built yet (ADR 0011)              | PASS   | nothing added                              |
| Test placement (ADR 0022)             | PASS   | tests stay beside their subjects           |
| Versions and catalogs                 | PASS   | no dependency added                        |
| Deploy modes (ADR 0076)               | PASS   | same everywhere                            |
| Licence tier (ADR 0077)               | PASS   | free                                       |
| Docs and ADRs                         | PASS   | ADR 0307 Note (owner, STA-3119), changeset |

## Deploy modes

| Mode       | Behaviour |
| ---------- | --------- |
| SaaS       | same      |
| On-prem    | same      |
| Air-gapped | same      |

## Correctness properties

- **P-001**: for every web band whose tiles' minimum widths fit in it, from 36rem, the tiles are one row — Validates: FR-001
- **P-002**: for every web band whose tiles' minimum widths add up to more than it, no tile is narrower than its minimum width, and the row wraps — Validates: FR-002
- **P-003**: for every figure in a band, the text drawn is the figure's text with only the space after its currency made breakable, and no ellipsis — Validates: FR-003
- **P-004**: the contract comment, the ADR Note, the web `KpiGroup` comment, the e2e comment and the changeset state the same Band, and none says the owner has still to decide — Validates: FR-004, FR-005

## Architecture overview

`KpiGroup` (web) fills `KpiBandContext` and lays its children out as a wrapping flex row inside a 36rem container query.
Each `Stat` or `Kpi` reads the context, works out its figure's widths with `useFigure` and `figureOf`, and declares its
minimum width. The browser's flex wrap does the rest. Native `KpiGroup` is a two-column wrap. `KpiGroupContractProps` is
the shared props type, and its comment describes both runtimes.

## Components and responsibilities

- `KpiGroupContractProps` (`src/contracts/`): the props shared by web and native; its comment states the Band.
- `KpiGroup` (web): the wrapping row and the context; its file comment names the amended decision.
- `Stat` and `Kpi` (web): the figure's size and the tile's minimum width. Unchanged in this step.
- ADR 0307: the Note of 2026-12-03 amends decision 18.

## Files and folders

```text
apps/docs/src/docs/adr/
└── 0307-panel-v3-1-resource-tables-placements-widgets-slots-and-dashboards.mdx   (Note; done with this spec)
.changeset/
└── ui-kpi-group-wrap.md                                                           (done with this spec)
packages/design-system/ui/src/
├── contracts/types/kpi-group-contract-props.type.ts                               (comment; after approval)
├── react/kpi-group/kpi-group.tsx                                                  (comment; after approval)
└── react/kpi-group/__tests__/kpi-group.e2e.test.ts                                (comment; after approval)
```

## Data models and migrations

none

## Contracts

The type does not change. Its comment becomes, in substance:

```ts
/**
 * Purpose: `KpiGroupContractProps`, the props of every runtime's `KpiGroup`: a band of KPIs. On web it is one row with
 *          dividers when its tiles fit at their minimum widths, and wraps onto further rows when they do not; on
 *          native it is two to a row and wraps. No figure is cut, split or scrolled out of view.
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0307 (decision 18: the Band place, as
 *                     amended on 2026-12-03, STA-3119); STA-1371; STA-3065.
 */
export interface KpiGroupContractProps {
  readonly children: ReactNode;
  readonly label: string;
}
```

## Error handling

none: no runtime path changes.

## Security and tenancy

none

## Testing strategy

- AC-001, AC-002: `react/kpi-group/__tests__/kpi-group.e2e.test.ts`, `test.fixme` until STA-3110.
- AC-003: `core/functions/__tests__/figure-of.function.test.ts`, `react/stat/__tests__/stat.test.tsx`,
  `react/kpi/__tests__/kpi.test.tsx`.
- AC-004, AC-005: read the contract comment against the ADR Note, and `git grep -i "owner must"` over the package and
  the changeset (SC-003).
- The tests run later on the box (label `needs-testing`); nothing installs or tests on a workstation.

## Rollout

One patch changeset for `@stackra/ui` (`.changeset/ui-kpi-group-wrap.md`). The comment edits ship with it.

## Delegation and risk plan

One session, one branch (`figentra/sta-3065-kpi-group`). The comment edits wait on the Planned approval of this spec.

## ADRs

ADR 0307 (decision 18, Note of 2026-12-03), ADR 0302 (decision 3), ADR 0502 (decision 2).

## Docs

ADR 0307 Note; the changeset.

## Complexity tracking

none
