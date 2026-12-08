---
"@stackra/ui": minor
---

New `ViewerStack`, on web and native (STA-3799). It shows who else is on a record now: small avatars (three by default), a "+N" count that a screen reader hears as "N more people", and the counts as text ("5 viewing · 1 editing"). It draws nothing while nobody else is there. `RecordViewer` adds `isEditing` to `AvatarGroupItem`. The words are in all seven languages.
