---
"@stackra/runway": minor
---

A service member's `runway.yaml` may now send that service somewhere other than the root's services destination, one
environment at a time: `environments.<env>.destinations.services` (ADR 0542 decision 2, STA-3559). A repository can
then run some services on Cloudflare Workers and keep the rest where the root sends them. Before, gen already read a
member's own destination, and the root schema's text said a member may override its own, but the service schema
refused the key, so `runway validate` failed on the only way to do it. The block is closed: only `services`, a
non-empty destination name. `runway show --resolved --member` shows the member's choice as its `destination`, marked
`member`, over the root's line in that environment only. A Workers service still ships only with its
`targets.cloudflare-workers.members` entry in the root runway.
