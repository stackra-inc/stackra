/**
 * Stackra file contract:
 * Purpose: `COMPOSE_IMAGES`, the images the Compose target runs beside the app when the root runway names none, each
 *          a slim variant pinned by its multi-platform index digest: Postgres (`postgres:17-alpine`), the queue for
 *          events (`nsqio/nsq:v1.3.0`, the self-hosted queue the engine supports), the Node base every app image is
 *          built on (`node:22-bookworm-slim`, the same base the step 7 spike used), and the throwaway registry the
 *          engine's image build pushes to (`registry:2.8.3`).
 * Boundary: data only. A root runway overrides one with `environments.<env>.infra.<postgres|nsq>.image` (pinned by
 *           digest; an unpinned override is refused by `composeDeployOf`). Digests were read from the registry on
 *           2026-12-05; a bump is a reviewed change to this file.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0170 (an image is pinned by digest); STA-2910.
 */

/** The default images, each `<repository>:<tag>@sha256:<index digest>`. */
export const COMPOSE_IMAGES = Object.freeze({
  /** The database server. */
  postgres:
    "postgres:17-alpine@sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73",
  /** The event queue (one `nsqd`). */
  nsq: "nsqio/nsq:v1.3.0@sha256:1a369c146af71bc95c25d54b375a2b98452478c1eaf4e85f8fcb01da20f2c78a",
  /** The throwaway local registry the engine's build pushes to, so no container ever holds the Docker socket. */
  registry:
    "registry:2.8.3@sha256:a3d8aaa63ed8681a604f1dea0aa03f100d5895b6a58ace528858a7b332415373",
  /** The Node base of the builder and of the app image. */
  node: "node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb",
});
