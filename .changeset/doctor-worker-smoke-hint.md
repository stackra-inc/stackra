---
"@stackra/cli": patch
---

`stackra doctor` warns when a Worker member of the root runway (`targets.cloudflare-workers.members`) has no smoke
check, in the new row `Worker smoke checks` under Repo, because a 0.34.0 Worker deploy refuses such a member before
anything ships. The row names only the member keys (never a smoke URL or bearer variable), points at change 18 of the
"Upgrade to 0.34" note in the docs, never fails, and is not one of the quick checks `stackra dev` runs. A runway with
no Worker members gets no row.
