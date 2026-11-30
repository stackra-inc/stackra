---
"@stackra/repo-checks": minor
---

`checkEncoreService` accepts Encore's own `"~encore/*": ["./encore.gen/*"]` path beside a service's imports paths
(`ENCORE_GEN_PATHS`, exported from `./node`), which a service in typed Encore mode needs for its generated
`~encore/auth` import (STA-2934). Any other extra path is still refused.
