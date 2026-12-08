/**
 * Stackra file contract:
 * Purpose: `ENGINE_RELEASES`, the runtime engine releases the Compose target's builder may download, each with the
 *          SHA-256 of its Linux tarball per architecture, and the address the tarballs are served from. The builder
 *          image refuses a tarball whose checksum differs (`sha256sum -c`), so an image is only ever built with the
 *          engine the app pins (`stackra.engine` in the root package.json).
 * Boundary: data only. The engine is Encore (ADR 0517 decision 13: internals keep its name); no user-facing text built
 *           from this constant names it. A version missing here is refused by the build with the versions it knows.
 *           Checksums were computed on 2026-12-05 by streaming each tarball from the address above (trust on first
 *           use: the engine publishes no second source, the GitHub release has no such asset, and no signature was
 *           found); the arm64 one was exercised by the Compose proof, the amd64 one not yet. Adding a version is a
 *           reviewed change.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and ruling 1 (the engine is hidden); ADR 0517 (decisions 11
 *                     and 13); the encore-on-this-mac note (1.58.10 is the pinned engine).
 */

/** The engine's Linux tarballs: the address pattern and each version's checksums by architecture. */
export const ENGINE_RELEASES = Object.freeze({
  /** The tarball address; `{version}` and `{target}` (`linux_arm64`, `linux_amd64`) are filled in. */
  url: "https://d2f391esomvqpi.cloudfront.net/encore-{version}-{target}.tar.gz",
  /** Each known version's SHA-256 per target. */
  checksums: Object.freeze({
    "1.58.10": Object.freeze({
      linux_arm64: "ec5c2e7d492ecb0dd2c9d99edcd4e9530c1e2964137319cfb573b4425f4c147a",
      linux_amd64: "1c57b1fd01d7e534a8dfbae3919657062ff263a8dfd2fab8c18388d2e3d51b2d",
    }),
  }) as Readonly<Record<string, Readonly<Record<"linux_arm64" | "linux_amd64", string>>>>,
});
