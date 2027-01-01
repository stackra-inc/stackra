---
"@stackra/runway": patch
---

Workers deploys pass `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the environment to wrangler, and name those variables when neither the token nor a stored `wrangler login` is available.
