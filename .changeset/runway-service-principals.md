---
"@stackra/runway": minor
"@stackra/infra-aws-runtime": patch
---

Runway now provisions the identity each calling service uses for service-to-service calls (STA-3586).

`@stackra/runway`: a `service_principal` resource in the root `runway.yaml` names a calling service (`key`,
`<product>.<member>`), its `svc_` public `id` (the one OS access grants name), an optional tenant (`scopeId`) and, when
a member of this repository calls with it, that member (`caller`). A service member accepts calls from a principal by
naming it in its `uses`. The new `runway principals <env>` command prints the plan anywhere. With `--apply`, in a CI
job only, it creates each caller's ZITADEL service account, writes a new account's key file as the caller's Worker
secret (`IDENTITY_SERVICE_ACCOUNT_KEY`, or the name its `identity.service_tokens.keySecret` gives), and prints each
receiving member's `identity.service_principals` rows; `--write` puts them in its `runway.yaml`, where
`ConfigServicePrincipalsDriver` reads them. An existing account keeps its key unless `--rotate` is given. New: the
`ServiceAccounts` port with `ZitadelServiceAccountsDriver` and `MemoryServiceAccountsDriver`, the
`WranglerWorkerSecretsDriver` of the `VaultWriter` port, `servicePrincipalPlan`, `servicePrincipalRowsOf`,
`serviceAccountNameOf`, `provisionServicePrincipals`, `writeServicePrincipalRows` and `SERVICE_PRINCIPAL_SETTINGS`. No
key file is ever printed or written to disk.

`@stackra/infra-aws-runtime`: the runtime plan skips a `service_principal` resource. It is an identity, not an AWS
resource, so it plans nothing and costs nothing.
