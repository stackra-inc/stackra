---
"@stackra/ui": patch
---

The native `RecordPager` no longer announces its place when it first shows. The list's order usually arrives a render after the pager mounts, so the first place drawn was announced as if the person had moved; the place is now said only when it changes from one shown place to another (STA-3747).
