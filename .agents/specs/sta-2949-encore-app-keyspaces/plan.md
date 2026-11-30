# Implementation Plan: Keep an app's own Encore keyspaces beside the generated cache

**Spec**: `.agents/specs/sta-2949-encore-app-keyspaces/spec.md` · **Linear**: STA-2949 · **Date**: 2026-11-30

## Summary

`EncoreNames.keyspaces` takes, under any subject but the generated two, an `EncoreAppKeyspace`
(`{ name, cluster, declared: "elsewhere" }`). `encoreResourcesOf` adds it as a locked row with its cluster and checks
it; the collision check keys keyspaces by cluster; `checkEncoreNameLock` adopts it back declared elsewhere. No emitter
reads these rows. `provideEncoreCache` keys its slot by member and `EncoreCacheDriver` picks its member by
`cache.encore.member`, or the only one provided.

## Key trade-off

- **Passthrough, not a port.** The ruling keeps the app's keyspaces in its own code for launch; gen only records them,
  so a rename fails the lock and a stray refusal never blocks a conversion.
- **Cluster not locked.** Moving codes onto a `noeviction` cluster is the planned follow-up; a moved keyspace starts
  empty there, which is acceptable for short-lived codes.
- **Member chosen by config.** The driver cannot see its member; a one-member process needs nothing, and several
  members name theirs with `cache.encore.member` (the multi-member target writes it, STA-2932).

## Proof

One `encore parse`-level check on box 2: an app with `services/lib/clusters.ts` declaring both clusters and an
`IntKeyspace` on each, and a service whose generated `cache.ts` references the evicting cluster with
`CacheCluster.named` (see the PR description for the result).
