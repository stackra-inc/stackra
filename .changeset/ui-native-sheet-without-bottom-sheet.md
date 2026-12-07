---
"@stackra/ui": patch
---

The native `Drawer` and `Sheet` open in an app without the optional `@gorhom/bottom-sheet` peer (STA-3590). Before,
they rendered HeroUI Native's `BottomSheet.Content`, which is undefined without that peer, and threw "Element type is
invalid … got: undefined". They now draw through `BottomSheetLayer`: HeroUI Native's sheet when the peer is installed,
else a React Native `Modal` sheet with the same props (backdrop, `isDismissable` for the scrim and the Android back
button, `label`, a modal container for screen readers, the inset and the bottom safe area), which does not drag or
snap. A `Select`, `ComboBox`, `ModelPicker`, `MoneyField` currency picker or `Menu` that asks for a bottom sheet opens
as HeroUI Native's dialog (a menu, its popover) without the peer. The README documents the optional peer.
