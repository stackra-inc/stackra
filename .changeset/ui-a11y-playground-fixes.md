---
"@stackra/ui": patch
---

Accessibility fixes the playground's axe and layout checks found (STA-3866):

- `RequirementsChecklist` rows and `MarkerMap` list rows are named by all of their visible text, so axe's label-in-name rule (WCAG 2.5.3) passes.
- An idle `LiveCursor` fades only its arrow and its tag's border, so the collaborator's name keeps 4.5:1.
- `SuccessState`'s "What failed" and "What happens next" parts are named groups, not region landmarks, so two success states on a page no longer repeat a landmark.
- `TerminalDemo` paints each line's sign (`✓`, `❯`, `$`, `?`) as CSS generated content, so axe's contrast check is no longer left undecided.
- `BentoCard` draws its art under the heading and lines, not behind them, and the media over the art stands on the card's surface, so no text sits on the art's pixels.
- A static floating `TabBar` can shrink in a grid or flex parent, so the pill never runs off a 320 px phone.
- `SchedulingBoard` names every slot's column header (off the hour, for screen readers only) and draws the now marker inside the header of its column, as the grid pattern needs.
