---
"@stackra/ai": minor
---

Safer links on the assistant wire. `isAppPath` and `isHttpsLink` join `@stackra/ai/contracts`: an app path is read
after backslashes become slashes, so `//host` and `/\host` (which browsers resolve off the origin) are refused, as are
whitespace and control characters. `source-url` and `file` chunks use them, and an `answer.actions` item whose action
is `navigate` must target an app path or an `https:` link, so the server drops a block that would run `javascript:`,
open `data:` or leave the origin unseen.
