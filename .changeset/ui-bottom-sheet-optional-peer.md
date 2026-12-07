---
"@stackra/ui": patch
---

`@stackra/ui` declares `@gorhom/bottom-sheet` as an optional peer (`^5.2.9`, the range `heroui-native` asks for), as
it does every other native peer it probes (STA-3590 follow-up). An app that installs it now gets a version check from
its package manager; an app without it still opens `Drawer` and `Sheet` as the React Native `Modal` sheet. Nothing
changes at runtime.
