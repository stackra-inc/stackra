# Security policy

The full policy is [Report a vulnerability](https://docs.stackra.figentra.com/customers/disclosure) on the docs site.
The contacts are also in [security.txt](https://docs.stackra.figentra.com/.well-known/security.txt) (RFC 9116).

## Reporting a vulnerability

Do not open a public issue, discussion or pull request. Report privately, by either route:

- GitHub: [report a vulnerability](https://github.com/stackra-inc/stackra/security/advisories/new) (private
  vulnerability reporting on this repository's Security tab).
- Email: security@figentra.com

Include the affected package or member, the version or commit, steps to reproduce, and the impact you see. Never put a
secret value in a report; name the secret instead.

## Supported versions

Every `@stackra/*` package releases at the same version, and a fix always ships as a new version.

| Version         | Security fixes                         |
| --------------- | -------------------------------------- |
| 0.34.x          | yes                                    |
| older than 0.34 | no: upgrade to the newest 0.34 release |

## What to expect

| Step                                              | Target                                                     |
| ------------------------------------------------- | ---------------------------------------------------------- |
| Acknowledgement                                   | within 3 business days                                     |
| Confirmed or declined, with a severity (CVSS 4.0) | within 10 business days                                    |
| Fixed release, critical or high                   | within 30 days of confirming                               |
| Fixed release, medium or low                      | within 90 days of confirming                               |
| Public disclosure                                 | when the fix ships, or 90 days after the report, if sooner |

The acknowledgement target is in force. The other targets and the safe harbour are the proposed policy, in force once
the owner signs it.

## Safe harbour

We will not take legal action against good-faith research that follows this policy: test only your own install or as
little of our services as you need, never access or keep data that is not yours, do not degrade a service, and give
us a reasonable time to fix before you tell anyone else.

## Advisories and CVE ids

Each confirmed vulnerability is published as a GitHub security advisory on this repository, with the affected and
fixed versions and a CVE id requested from GitHub. The affected versions are deprecated on the registry with a message
naming the fixed version. Reporters are credited in the advisory unless they ask not to be.

## Supported versions

| Version                            | Gets security fixes |
| ---------------------------------- | ------------------- |
| The latest release of `@stackra/*` | Yes                 |
| Any earlier release                | No: upgrade         |

Every `@stackra/*` package, and every `@stackra-pro/*` package, is released at one shared version, from `main`
only. A security fix ships as the next release (a new patch or minor); a published version is never replaced and
there are no maintenance branches, so a fix is not back-ported to an older version. Before 1.0, read the release
note of a minor release before upgrading, as it can carry a breaking change. A longer support window is not offered
yet ([support and versioning](https://docs.stackra.figentra.com/customers/support)).

## Verifying a release

Integrity of a published `@stackra/*` package rests on its npm provenance (`npm audit signatures`) and the
cosign-signed CycloneDX SBOM attached to each GitHub release; the release's `sha256sums.txt` is a convenience. The
[security overview](https://docs.stackra.figentra.com/customers/security#supply-chain) shows the `cosign` command.

## Scope

The `@stackra/*` and `@stackra-pro/*` packages, the `stackra` CLI and the starter it writes, the Stackra registry
(`npm.stackra.figentra.com`), the docs site, and the reference apps and services in this repository. The programme
behind this policy is [ADR 0187](apps/docs/src/docs/adr/0187-security-and-compliance-programme.mdx).
