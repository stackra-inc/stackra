/**
 * Stackra file contract:
 * Purpose: unit tests of `dataRoleUrl` (ADR 0544 decisions 3 and 7): every node's HAProxy on the role's port, the
 *          percent-encoded user and password, and verified TLS (`sslmode=verify-full`) for every role but Hyperdrive's
 *          origin user, which keeps `require` until its CA is uploaded (STA-3977 F8).
 * Boundary: test only; pure; the password is made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 3, 7); STA-3977 (F8).
 */
import { describe, expect, it } from "@stackra/testing";

import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { dataRoleUrl } from "#core/functions/data-role-url.function";

/** A role group's endpoint on two nodes. */
const endpoint = { hosts: ["10.0.0.11", "10.0.0.12"], port: 5433 };

describe(dataRoleUrl, () => {
  it.each([DataRoleKind.App, DataRoleKind.Migrator, DataRoleKind.Ro, DataRoleKind.Analytics])(
    "verifies the server for the %s role",
    (kind) => {
      expect(
        dataRoleUrl({ database: "pay_production", endpoint, kind }, "pay_app_a", "p@ss/w"),
      ).toBe(
        "postgresql://pay_app_a:p%40ss%2Fw@10.0.0.11:5433,10.0.0.12:5433/pay_production?sslmode=verify-full",
      );
    },
  );

  it("keeps require for Hyperdrive's origin user", () => {
    expect(
      dataRoleUrl({ database: "pay_production", endpoint, kind: DataRoleKind.Hd }, "pay_hd_a", "x"),
    ).toMatch(/\?sslmode=require$/);
  });
});
