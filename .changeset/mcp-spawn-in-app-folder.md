---
"@stackra/mcp": patch
---

`stackra mcp` starts the engine's tools server in the service folder that holds the app file `stackra gen` wrote, not at the repository root where gen refuses to keep one, so the engine finds its app and the proxied tools appear. The app id now comes from that app file, never from the runway file; an empty or missing id leaves `--app` out, and the engine serves the app of its folder. Every case that does not start (no app file, an unreadable one, a missing engine, no answer in ten seconds) prints one line saying why, which names no engine and, without an app file, says to run `stackra gen`. The README says where the app file is looked for: `services`, its members, then their sub-folders, level by level in name order, with dot folders, `node_modules` and gen's folders skipped and links never followed.
