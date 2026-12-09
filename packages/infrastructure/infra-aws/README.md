# @stackra/infra-aws

The free AWS foundation of a Stackra product as Pulumi TypeScript (ADR 0171): for each environment the data key, the
files bucket, the Postgres backups, the GitHub OIDC deploy role, the Encore Cloud access role and the budget; and for
the product as a whole the Pulumi state backend and the backup account. Everything is read from the root
`runway.yaml`. Agents only preview these programs or run them under Pulumi's mocks; `pulumi up` belongs to the owner
or the environment's deploy job.

**Tier:** `tier:lib` (`packages/infrastructure/infra-aws`). Entries `.`, `./node` and `./testing`. Depends on
`@stackra/contracts`, `@stackra/runway`, zod and `@pulumi/aws`; `@pulumi/pulumi` is a peer.

## What is here

| Entry       | Symbol                                       | Use                                                                                               |
| ----------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `.`         | `awsBaselineConfig(root, env, origins)`      | one environment's typed config, plain JSON (gen writes it to a file)                              |
| `.`         | `awsAccounts(root)`                          | the shared, backup and environment accounts for the account-wide stacks                           |
| `.`         | `AwsHealthIndicatorDriver`, `InfraAwsConfig` | the `HealthIndicator` driver: the region's STS endpoint answers; its target is `config.infra_aws` |
| `./node`    | `awsBaseline(config)`                        | the environment stack                                                                             |
| `./node`    | `stateBackend(accounts)`                     | the Pulumi state bucket and key in the shared tooling account                                     |
| `./node`    | `backupAccount(accounts)`                    | the vault and replica bucket in the backup account                                                |
| `./node`    | `resolveRef(value)`                          | a `ref:<path>` value read from the stack config                                                   |
| `.`         | `regionLock({ sid, regions, exempt })`       | the SCP that denies regional actions outside `regions`, except `GLOBAL_ACTIONS` and `exempt`      |
| `./node`    | `organizationLayout(name, args)`             | the Organization: trusted services, policy types, root access, units by path, policies, targets   |
| `./node`    | `productAccount(name, args)`                 | account vending: account in its unit, opt-in region, budget, sign-in roles and their entitlements |
| `./node`    | `accessRoles(name, args)`                    | sign-in roles trusted by Account Access Manager, each with one entitlement                        |
| `./testing` | `mockPulumi(config?)`, `outputOf(output)`    | Pulumi's mocks and an output reader, for tests of a composed program                              |

`.` never loads Pulumi, so gen can derive the config without it.

**Health timeout.** The health probe is one `GET` through `outboundFetch`, sent once and bounded by `healthTimeout`
(`config.infra_aws`, a duration, `5s` by default, above zero and at most five minutes); a target that does not answer in
time reports `down` (ADR 0260 amendment 2026-12-09, STA-3923).

## The three stacks

```ts
// .stackra/infra/index.ts (generated), one stack per environment
import { awsBaselineConfig } from "@stackra/infra-aws";
import { awsBaseline } from "@stackra/infra-aws/node";

const config = awsBaselineConfig(root, "staging", ["https://console.staging.acme.example"]);
export const foundation = awsBaseline(config);

// the stacks repository's core stack (shared tooling account) and backup stack (backup account)
export const state = stateBackend(awsAccounts(root));
export const backups = backupAccount(awsAccounts(root));
```

Each program builds an AWS provider pinned to its one account (`allowedAccountIds`) and region, with the cost tags as
default tags (`project`, `env`, `service: infra-aws` and every `providers.aws.requiredTags` key). Credentials come from
where the program runs: the owner's SSO session, or the deploy job's OIDC role. There are no IAM users (ADR 0172).

| Stack           | Creates                                                                                                                                                                                                                                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `awsBaseline`   | the data key (rotating; the backup account may use it for copies)                                                                                                                                                                                                                                                                                    |
|                 | the files bucket when a service default puts `filesystem.disk` or `media.disk` on `s3`: private, SSE-KMS, the media CORS rule (`PUT` from the app origins with `content-type` and `x-amz-meta-*`), `uploads/` expired after a day, replaced versions expired after `shared.buckets.lifecycle.expireNoncurrentDays`, replicated to the backup account |
|                 | Postgres backups when `shared.database.backups` is set: point-in-time recovery for 14 days (`pitr: true`), a daily snapshot copied to the backup account for `retentionDays` (35 by default), ADR 0186                                                                                                                                               |
|                 | with backups, a topic AWS Backup of the account publishes the vault's failed backup, copy and restore jobs to (`backupAlertTopicArn`; failures only, no successes)                                                                                                                                                                                   |
|                 | the infra role `<project>-<env>-infra`, trusted only by `repo:<org>/<repo>:environment:<env>` over GitHub OIDC                                                                                                                                                                                                                                       |
|                 | from the account's first environment: the GitHub OIDC provider, the Encore Cloud role (external id) and the monthly budget, alerting at each threshold and, outside production, denying new spend to the infra and Encore roles at `stopNonProdAt`                                                                                                   |
| `stateBackend`  | a KMS key and a versioned bucket that refuses plain HTTP and any other server-side encryption; each environment's infra role may read and write                                                                                                                                                                                                      |
| `backupAccount` | a KMS key, the vault `<project>-backup` (copies in from the environment accounts, early deletion denied to everyone, a vault lock, failures on `alertTopicArn`) and the replica bucket `<project>-backup-<account>`                                                                                                                                  |

Roles that another stack trusts have fixed names (`<project>-<env>-infra`, `-replication`), and policies name them in
an `aws:PrincipalArn` condition, so the stacks can be applied in any order.

## The management account's stacks

`organizationLayout` and `productAccount` run in an organization's management account, from a stacks repository that
holds the ids and the list of accounts (for Figentra, `figentra/infra`). Nothing here names an account.

- The organization is `protect`ed and kept on delete; a vended account is `protect`ed and never closed by Pulumi.
- An account's billing access and creation role are not readable afterwards, so they are ignored on diff; an
  imported account shows no change.
- A vended account gets a provider that assumes the role Organizations made in it (`OrganizationAccountAccessRole`
  by default). Its budget and sign-in roles go through that provider; the entitlements go through the management
  account's provider, in the Account Access application's region.
- `reader` adds a read-only role trusted by the management account's preview role; with `readOnly`, the account's
  provider assumes it instead of the access role, so a pull-request preview never holds admin in a member account.
- `regionLock` gives the account its own region SCP (`regionLock` above), attached to the account. One account
  serves a product in all its regions, so the lock is per account, not per unit.
- Each sign-in role trusts `account-access.amazonaws.com` with `sts:AssumeRole` and `sts:SetContext`. AWS's
  examples add `sts:TagSession`; add it when a sign-in needs session tags.
- `regionLock` keeps the global services open (IAM, Organizations, STS, Route 53, CloudFront, WAF, billing,
  support). An action a region lock refuses that a global service needs joins `GLOBAL_ACTIONS` in the same change.

## What the root runway must hold

```yaml
providers:
  aws:
    region: me-central-1
    accounts:
      shared: ref:aws.accounts.shared # the Pulumi state
      backup: ref:aws.accounts.backup # snapshot copies and replicas (ADR 0186)
      nonprod: ref:aws.accounts.nonprod
      prod: ref:aws.accounts.prod
    budgets:
      thresholds: [50, 80, 100]
      stopNonProdAt: 100
      monthlyUsd:
        nonprod: ref:aws.budgets.nonprod
        prod: ref:aws.budgets.prod
    requiredTags: [env, service, tenant]
  github:
    org: acme
    repo: acme-platform
environments:
  production:
    encore:
      account: prod # the key above
    regions: [uae] # optional; each AWS region must be providers.aws.region, so backups stay in its jurisdiction
    shared:
      database:
        backups:
          retentionDays: 35
          pitr: true
      network:
        egress:
          staticIps: 2 # Elastic IPs partners allow-list (ADR 0402)
regions:
  uae: { cloud: aws, location: me-central-1, jurisdiction: ae }
```

The runway file has no engine block (removed in 0.34.0). An environment whose services ship to the engine's cloud
takes its AWS link from the Runway configuration (`RunwayConfig.encoreAwsAccountId` and `encoreExternalId`, `ref:`
values), which the stack program passes as `awsBaselineConfig`'s fourth argument.

`retentionDays` past 35 is refused unless the environment states `cryptoShredded: true` (ADR 0188 decision 3: a backup
must not outlive an erasure, or erasure must destroy the data key that reads it).

### The backup vault lock

`backupAccount` locks the backup vault (AWS Backup Vault Lock) so a recovery point can be neither deleted nor shortened
before `minRetentionDays`, nor kept past `maxRetentionDays`. Both default to the shortest and longest `retentionDays`
of the environments (35 when none sets it); set them under `providers.aws.backupLock` only to widen the window. A bound
that would refuse an environment's copies is refused, and so is a `maxRetentionDays` past 35 unless an environment keeps
crypto-shredded copies that long (ADR 0188 decision 3).

```yaml
providers:
  aws:
    backupLock:
      minRetentionDays: 7 # optional; at most the shortest retentionDays
      maxRetentionDays: 35 # optional; at least the longest retentionDays
      # compliance: true # DANGER: see below
      # changeableForDays: 3
```

The lock is **governance mode** by default: a principal allowed `backup:DeleteBackupVaultLockConfiguration` in the
backup account can still remove or change it.

> **Compliance mode is irreversible.** `compliance: true` with `changeableForDays` (3 or more, both required) makes the
> lock permanent once those days pass: nobody, not the root user and not AWS Support, can then remove the lock, change
> the bounds, delete the vault or shorten a recovery point, and a copy whose retention falls outside the bounds is
> refused for good. Settle `retentionDays` and the bounds first; only during the cooling-off days can the lock still be
> deleted. It stays off until the owner decides.

`awsBaselineConfig` refuses an environment with backups or replicated files whose AWS regions are not
`providers.aws.region`: a region in another jurisdiction gets its own account and stack. The stack exports `egressIps`
(for partner allow-lists, and the webhooks member's `webhooks.egress.addresses` with the account's region as
`webhooks.egress.region`) and `egressAllocationIds` (for the network's NAT gateways); the addresses are retained when the
stack drops them. `@stackra/infra-gcp` reserves its twin, regional external addresses for a Cloud NAT.

An account id is a quoted string or a `ref:`: YAML reads an unquoted one as a number and drops its leading zeros.
`ref:aws.accounts.prod` reads the stack config key `aws` and walks `accounts.prod` (ADR 0171 decision 4).

## Owner steps

- Apply `stateBackend` first, then record its outputs as `aws.state.bucket` and `aws.state.kmsKey`.
- Switch on cross-account backup in the organisation's management account, and keep the backup account in the same
  organisation.
- Paste each account's `encoreRoleArn` output into Encore Cloud's AWS connection.
- Encrypt each environment's database with its data key: an AWS-managed key cannot be shared, so the snapshot copy
  would fail.
- Subscribe the budget topic (`budgetTopicArn`) to the alerting channel.
- Subscribe each backup alert topic (`backupAlertTopicArn` of every environment stack with backups, and `alertTopicArn`
  of the backup stack) to the alerting channel. The topics carry failures only, so no subscription filter is needed.
- Decide whether the backup vault lock moves to compliance mode (`providers.aws.backupLock`, irreversible; see above).
- Send `egressIps` to each partner that allow-lists our calls, and attach `egressAllocationIds` to the NAT gateways.
- Fill the Docker Hub login of ECR's pull-through cache (`dockerHubCacheSecretArn`, secret
  `ecr-pullthroughcache/docker-hub`, from the account's first environment) with `{"username": …, "accessToken": …}`, a
  Docker Hub read-only token. Runway workloads then pull `<account>.dkr.ecr.<region>.amazonaws.com/docker-hub/<image>`.

## Not here

The VPC, the database server, caches and queues are Encore Cloud's or the runtime stack's (ADR 0171 decision 5). pgaudit
(ADR 0212 decision 5) is not configured on AWS: it needs the database's parameter group (`shared_preload_libraries`,
`pgaudit.log`) and its CloudWatch log export, and Encore Cloud owns that instance; `@stackra/infra-gcp` configures it on
Cloud SQL. The connection proxy on AWS is RDS Proxy (ADR 0473 decision 1), not built here for the same reason:
the proxy targets the Encore-owned instance and its credentials secret. Until it exists, `DATABASE_URL` and
`DATABASE_DIRECT_URL` are the same server and each service keeps to its pool budget on its own (`poolMaxOf`). Serving
`public/` media through a CDN, a pull-request preview role and the Bedrock budget are open (see the spec).
