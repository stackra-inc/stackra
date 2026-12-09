/**
 * Stackra file contract:
 * Purpose: unit tests of `mapComposeHostPaths` (STA-3273): each local folder becomes its host folder where it starts a
 *          path (`-f <folder>/x`, `<folder>:/app`, the folder itself) and the folders it named are listed once; a longer
 *          folder wins over its prefix; a folder is never replaced inside a longer name (`/work/app` in
 *          `/work/application`); a value that names no folder is unchanged.
 * Boundary: test only; plain strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { mapComposeHostPaths } from "#core/functions/map-compose-host-paths.function";

const COMPOSE = "/work/acme/.stackra/deploy/compose/production";
const BUILD = "/work/acme/.stackra/build/app";
const FOLDERS = [
  [COMPOSE, "/srv/stackra/acme/production/compose"],
  [BUILD, "/srv/stackra/acme/production/build"],
] as const;

describe("mapComposeHostPaths", () => {
  it("maps a folder wherever it starts a path, and lists the folders named", () => {
    expect(mapComposeHostPaths(`${COMPOSE}/compose.yaml`, FOLDERS)).toEqual({
      text: "/srv/stackra/acme/production/compose/compose.yaml",
      named: [COMPOSE],
    });
    expect(mapComposeHostPaths(`${BUILD}:/app`, FOLDERS)).toEqual({
      text: "/srv/stackra/acme/production/build:/app",
      named: [BUILD],
    });
    expect(mapComposeHostPaths(BUILD, FOLDERS).text).toBe("/srv/stackra/acme/production/build");
    expect(
      mapComposeHostPaths(`${COMPOSE}/runtime.config.json:/config/a.json:ro`, FOLDERS).text,
    ).toBe("/srv/stackra/acme/production/compose/runtime.config.json:/config/a.json:ro");
  });

  it("tries the longest folder first and never maps inside a longer name", () => {
    const folders = [
      ["/work/app", "/host/short"],
      ["/work/app/build", "/host/long"],
    ] as const;
    expect(mapComposeHostPaths("/work/app/build/x", folders).text).toBe("/host/long/x");
    expect(mapComposeHostPaths("/work/application/x", folders)).toEqual({
      text: "/work/application/x",
      named: [],
    });
    expect(mapComposeHostPaths("/work/app:/work/app", folders)).toEqual({
      text: "/host/short:/host/short",
      named: ["/work/app"],
    });
  });

  it("leaves a value that names no folder", () => {
    expect(mapComposeHostPaths("--detach", FOLDERS)).toEqual({ text: "--detach", named: [] });
  });
});
