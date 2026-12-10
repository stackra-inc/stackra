---
"@stackra/runway": minor
---

Runway now owns the DNS records of the hosts it provisions on Cloudflare (STA-3856). Declare a remotely managed
tunnel's hostnames under `providers.cloudflare.tunnels` in the root `runway.yaml`. `runway dns apply <environment>` then
keeps, for each hostname, a proxied CNAME to `<tunnel id>.cfargotunnel.com` and an ingress rule placed before the
tunnel's catch-all. The rule can carry `originRequest` settings such as `http2Origin`. Every other rule is kept as it
was.

`runway dns plan` shows each record and rule first, labelled `create`, `adopt`, `update`, `delete`, `refuse` or `keep`.
Runway marks its records with `managed-by: runway <project>/<env>` in the comment. It changes or deletes only records
that carry its mark. It adopts an identical record that has no mark, and refuses any other record. `drift` exits 1 when
Cloudflare differs, `status` lists each hostname, and `runway plan` shows the declared records. `runDns` is exported for
the DNS stage of `runway up`.

The Workers deploy now attaches a declared Custom Domain that has no DNS record to a Worker that already exists. It uses
the Workers custom-domain API, which creates the record. Before, the deploy refused and asked the owner to attach it.
