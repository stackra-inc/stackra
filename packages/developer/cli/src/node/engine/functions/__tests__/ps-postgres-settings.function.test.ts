/**
 * Stackra file contract:
 * Purpose: unit tests of `psPostgresSettings` (STA-3294 review L1, N2): it reads the four engine settings from one
 *          `ps -ww -E` line, keeps a value with plain spaces whole, ends a value at a neighbour whose name is not a
 *          plain identifier (`BASH_FUNC_x%%=`) so nothing of it bleeds in, counts a name only at a variable boundary
 *          (never inside another item's value), and drops every other item.
 * Boundary: test only; pure strings, no process is read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10; review L1, N2).
 */
import { describe, expect, it } from "@stackra/testing";

import { psPostgresSettings } from "#node/engine/functions/ps-postgres-settings.function";

describe(psPostgresSettings, () => {
  it("reads the four settings and keeps a value with plain spaces whole", () => {
    expect(
      psPostgresSettings(
        "/bin/encore daemon -f HOME=/u ENCORE_SQLDB_HOST=127.0.0.1:55433 ENCORE_SQLDB_USER=postgres ENCORE_SQLDB_PASSWORD=two words pw ENCORE_SQLDB_DATABASE=postgres TOKEN=x\n",
      ),
    ).toEqual({
      ENCORE_SQLDB_HOST: "127.0.0.1:55433",
      ENCORE_SQLDB_USER: "postgres",
      ENCORE_SQLDB_PASSWORD: "two words pw",
      ENCORE_SQLDB_DATABASE: "postgres",
    });
  });

  it("never lets a neighbour with an odd name bleed into a value (N2)", () => {
    expect(
      psPostgresSettings(
        "encore daemon -f ENCORE_SQLDB_HOST=127.0.0.1:5432 BASH_FUNC_x%%=() { echo hi }",
      ),
    ).toEqual({ ENCORE_SQLDB_HOST: "127.0.0.1:5432" });
  });

  it("counts a name only at a variable boundary, never inside another value", () => {
    expect(psPostgresSettings("encore daemon -f NOTE=xENCORE_SQLDB_HOST=evil OTHER=1")).toEqual({});
    expect(psPostgresSettings("encore daemon -f")).toEqual({});
  });
});
