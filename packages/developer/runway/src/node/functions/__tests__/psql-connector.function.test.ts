/**
 * Stackra file contract:
 * Purpose: unit tests of `psqlConnector`'s TLS (STA-3977 F8): psql always runs with `PGSSLMODE=verify-full`, against
 *          the URL's `sslrootcert` or Pigsty's cluster CA; a URL that turns the check off is refused without quoting
 *          it; the URL's parts reach psql as variables, never as arguments.
 * Boundary: test only; a fake command runner records each call; the password is made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decision 8); ADR 0173; STA-3977 (F8).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { psqlConnector } from "#node/functions/psql-connector.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A runner that records each call's arguments and variables and answers an empty result. */
function recordingRunner(): {
  runner: CommandRunner;
  calls: { args: readonly string[]; env: Readonly<Record<string, string>> | undefined }[];
} {
  const calls: { args: readonly string[]; env: Readonly<Record<string, string>> | undefined }[] =
    [];
  const runner: CommandRunner = async (_command, args, options) => {
    calls.push({ args, env: options.env });
    return "[]";
  };
  return { runner, calls };
}

describe(psqlConnector, () => {
  it.each([null, "require", "verify-ca", "verify-full"])(
    "runs psql with verify-full and the cluster CA for sslmode %j",
    async (mode) => {
      const { runner, calls } = recordingRunner();
      const query = mode === null ? "" : `?sslmode=${mode}`;
      const connect = psqlConnector(
        `postgresql://admin:s3cret@10.0.0.11:5432/postgres${query}`,
        runner,
      );
      await (await connect("pay_production")).query("SELECT 1");
      expect(calls[0]?.env).toMatchObject({
        PGHOST: "10.0.0.11",
        PGSSLMODE: "verify-full",
        PGSSLROOTCERT: "/etc/pki/ca.crt",
        PGDATABASE: "pay_production",
      });
      expect(calls[0]?.args.join(" ")).not.toContain("s3cret");
    },
  );

  it("uses the URL's own sslrootcert", async () => {
    const { runner, calls } = recordingRunner();
    const connect = psqlConnector(
      "postgresql://admin:s3cret@db.internal/postgres?sslmode=verify-full&sslrootcert=%2Fopt%2Fca.pem",
      runner,
    );
    await (await connect("postgres")).run(["SELECT 1"]);
    expect(calls[0]?.env?.["PGSSLROOTCERT"]).toBe("/opt/ca.pem");
  });

  it.each(["disable", "allow", "prefer"])("refuses sslmode=%s without quoting the URL", (mode) => {
    const make = () =>
      psqlConnector(`postgresql://admin:s3cret@db.internal/postgres?sslmode=${mode}`);
    expect(make).toThrow(RunwayInvalidError);
    expect(make).toThrow(/does not verify the server/);
    expect(make).not.toThrow(/s3cret/);
  });
});
