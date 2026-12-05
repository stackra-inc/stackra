/**
 * Stackra file contract:
 * Purpose: `CONTAINER_DRIVER_KINDS`, the dev drivers a member can select whose dev backing is a container of the dev
 *          compose, by driver name to the dev infra kind that serves it (`DEV_INFRA_KINDS`): `valkey` (the cache, locks,
 *          queue broker and realtime stores) to `valkey`, `s3` (an object storage disk) to `seaweedfs`, `smtp` (mail)
 *          to `mailpit`, and `clamav` (the media scanner) to `clamav`. `stackra dev --postgres` refuses a member that
 *          selects one of these while the root runway's dev infra runs that kind, since only Docker can run it
 *          (STA-3294, question 10, risk R5).
 * Boundary: data only. A driver not listed here needs no container in dev (`memory`, `local`, `encore`, `log`).
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 2 of the spike's plan); ADR 0199 (decision 3); STA-2664 (item 6).
 */

/** Driver name to the dev infra kind whose container serves it. */
export const CONTAINER_DRIVER_KINDS: Readonly<Record<string, string>> = Object.freeze({
  valkey: "valkey",
  s3: "seaweedfs",
  smtp: "mailpit",
  clamav: "clamav",
});
