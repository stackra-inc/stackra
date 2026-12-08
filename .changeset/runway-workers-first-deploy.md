---
"@stackra/runway": patch
---

The `cloudflare-workers` provider now deploys a Worker that does not exist yet (STA-3722). Before anything ships it
looks each member's Worker up (`wrangler deployments status`, Cloudflare's code 10007 when there is none); a missing
Worker goes out through `wrangler deploy` at 100%, which creates it and attaches its Custom Domains, and is then smoked,
instead of failing on `wrangler versions upload` ("You cannot upload a new version of a Worker that does not yet
exist"). Later deploys keep the 0% stage, smoke and promotion. It also resolves each Custom Domain in public DNS first
and refuses, naming the record the owner must change, a domain that is a CNAME to another host (wrangler would replace
it without asking) and a domain with no record on a Worker that exists (a version upload attaches no Custom Domain, so
its smoke could never pass). A member that declares Custom Domains must smoke only hosts among them. Runway reads DNS
only and never changes a record.
