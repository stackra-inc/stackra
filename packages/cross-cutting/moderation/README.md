# @stackra/moderation

Stackra moderation: content reports from members (one open report per reporter and item, reasons as data) and the staff moderation queue (claim, decide, hide or restore, with an auto-hide threshold setting), over the ContentReports and ModerationTargets ports with a memory driver

**Tier:** `tier:lib` (`packages/cross-cutting/moderation`). Laid out in the programming model v3 (ADR 0294, 0295).

## Entry points

| Import                          | Holds                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@stackra/moderation`           | `ModerationSettings`, `ModerationService`, the errors, `moderationRulesOf`, the memory driver           |
| `@stackra/moderation/contracts` | the `ContentReports` and `ModerationTargets` ports, the words and the report, case and queue types     |
| `@stackra/moderation/node`      | `ModerationModule`; the report, claim and decide actions, the queue query, permissions and schemas      |
| `@stackra/moderation/testing`   | `FakeModerationTargets`                                                                                 |
| `@stackra/moderation/assets/*`  | `assets/lang/{en,ar}/moderation.json`                                                                   |

## Content reports and the moderation queue

Members report an item (a post, a comment, a photo, a profile); staff work the reports in one queue.

- **Report** (`moderation.content_report.create`, members): the item's kind and id, a `ReportReason` and an optional
  note. The reporter is the caller. A member cannot report their own item or one the host does not know; reporting an
  item again while their first report is open changes nothing. The reporter learns nothing about the case.
- **Case**: one per item, counting the open reports by reason. At `moderation.autoHideThreshold` open reports
  (default 5, 0 off) the item is hidden until staff decide. A report on a decided item opens its case again.
- **Queue** (`moderation.moderation_case.list`, staff): open and in-review cases, most reported first, then longest
  waiting; filter by state or item kind. Reporter ids are never in it.
- **Claim** (`moderation.moderation_case.claim`, staff): marks the case as being worked on; another staff member is
  refused until the claim lapses (`moderation.claimMinutes`, default 30).
- **Decide** (`moderation.moderation_case.decide`, staff, L3): `dismiss`, `hide`, `remove` or `restore`. The item's
  visibility is set through the host and the case's reports close. Every action is audited by the action pipeline
  (the item, the reason or the decision; never a member's note).

### What the host provides

A `ModerationTargets` driver for the kinds members may report: `authorOf(target)` (null for an unknown item) and an
idempotent `setVisibility(target, visibility)` (`visible`, `hidden`, `removed`). How a hidden or removed item is kept
(a flag, a soft delete) is the host's. `ContentReports` binds its memory driver by default (one process, nothing kept
across a restart); a host binds a durable one with a unique open report per reporter and item.

### Settings (dashboard)

| Setting                        | Default | What it does                                                         |
| ------------------------------ | ------- | -------------------------------------------------------------------- |
| `moderation.autoHideThreshold` | 5       | Open reports that hide an item until staff decide; 0 never hides.    |
| `moderation.claimMinutes`      | 30      | How long a staff member's claim lasts before another may take it.    |

## Tasks

| Task            | Command                                         |
| --------------- | ----------------------------------------------- |
| `build`         | `tsdown`                                        |
| `typecheck`     | `tsc --noEmit`                                  |
| `lint`          | `oxlint .`                                      |
| `test`          | `vitest run`                                    |
| `test:coverage` | `vitest run --coverage` (shared gate: 80/80/70) |
| `format`        | `oxfmt --write .`                               |
| `format:check`  | `oxfmt --check .`                               |
| `clean`         | `rm -rf dist coverage .turbo`                   |

Run one with `pnpm turbo run <task> --filter=@stackra/moderation`.
