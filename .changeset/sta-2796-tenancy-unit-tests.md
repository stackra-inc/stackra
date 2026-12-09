---
"@stackra/tenancy": none
---

Tests only, no release: the members driver test pages invitations with a well-formed id (the old one held an "i", which Crockford's base32 leaves out, so the driver rightly refused it as a cursor). The `scope.scope_nodes` guard names the tenant directory's files, which ADR 0541 (decision 2) has add and read a tenant's node through the scope package's own service, and a new check keeps them off the table, its model and its driver (STA-2796).
