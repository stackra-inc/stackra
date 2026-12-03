---
"@stackra/ui": minor
---

The web `TabBar` takes `variant` (`floating`, the default, or `docked`), and `TabBarVariant` is exported from `@stackra/ui/contracts` (STA-3125, ADR 0317 as amended on 2026-12-03). **Behaviour change:** the default look is now a floating pill, 62 px high, clear of the screen edges, with the current tab on an `accent-soft` lozenge, a 24 px icon over a 10 px label; pass `variant="docked"` for the earlier full-width bar with its top rule. In both looks a tab that is not current is drawn in `foreground`, not `muted`. A fixed bar now renders a hidden block of its own height after it, so a page that scrolls the document ends above the bar; a page that scrolls inside its own container pads itself. The native `TabBar` takes no `variant` and is unchanged.
