/**
 * Stackra file contract:
 * Purpose: unit tests of the Pigsty render and import (ADR 0544 decisions 2, 4, 7 and the Contract's render test): the
 *          rendered inventory round-trips (`render(parse(render(x)))` equals `render(x)` as text), holds no password,
 *          locks every app database down (`revokeconn`), keeps app logins out of PgBouncer's user list, and carries the
 *          creation-time settings; the OpenTofu inputs name servers, etcd members, bucket and tunnel host, and the vault
 *          by name only; a hand-written inventory with a password var or an unmanaged database is refused path by
 *          path, never quoting a value; text that is not YAML is refused without echoing it.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 1, 2, 4, 6, 7; Contract; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { euMain, payMain } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parsePigstyInventory } from "#core/functions/parse-pigsty-inventory.function";
import { renderDataCluster } from "#core/functions/render-data-cluster.function";
import { renderPigstyInventory } from "#core/functions/render-pigsty-inventory.function";

describe("renderDataCluster", () => {
  it("round-trips the inventory through parsePigstyInventory", () => {
    const cluster = euMain();
    const text = renderPigstyInventory(cluster, [payMain()]);
    const imported = parsePigstyInventory(text);
    expect(imported.refused).toEqual([]);
    const again = renderPigstyInventory(parseDataCluster(imported.cluster, "imported"), [
      payMain(),
    ]);
    expect(parse(again)).toEqual(parse(text));
  });

  it("renders no password, locks each database down and keeps app logins out of PgBouncer", () => {
    const text = renderPigstyInventory(euMain(), [payMain()]);
    // No `password:` key anywhere (job-variable NAMES such as patroniPassword are allowed).
    expect(text).not.toMatch(/^\s*(?:-\s*)?password\s*:/im);
    const vars =
      (parse(text) as { all: { children: Record<string, { vars: Record<string, unknown> }> } }).all
        .children["eu-main"]?.vars ?? {};
    const databases = vars["pg_databases"] as {
      name: string;
      revokeconn: boolean;
      comment: string;
    }[];
    expect(databases.map((entry) => entry.name)).toEqual(["pay_production", "pay_staging"]);
    expect(
      databases.every(
        (entry) => entry.revokeconn && entry.comment.startsWith("managed-by: runway "),
      ),
    ).toBe(true);
    const users = vars["pg_users"] as { name: string; pgbouncer?: boolean }[];
    expect(
      users.filter((user) => /_[ab]$/.test(user.name)).every((user) => user.pgbouncer === false),
    ).toBe(true);
    expect(vars["pg_checksum"]).toBe(true);
    expect(vars["pg_vip_enabled"]).toBe(false);
    expect(vars["pgbouncer_auth_query"]).toBe(true);
  });

  it("renders the OpenTofu inputs with names only", () => {
    const render = renderDataCluster(euMain(), [payMain()]);
    expect(render.files.map((file) => file.path)).toEqual([
      "pigsty/eu-main.yml",
      "data-eu-main.auto.tfvars.json",
    ]);
    const tfvars = JSON.parse(render.tfvars) as Record<string, unknown>;
    expect(tfvars["etcd_members"]).toEqual(["data-fsn1-1", "data-hel1-1", "data-nbg1-admin"]);
    expect(tfvars["backup_bucket"]).toBe("figentra-data-eu-main");
    expect(tfvars["tunnel_host"]).toBe("db-eu-main.tunnel.example.com");
    expect(tfvars["vault"]).toEqual({
      project: "figentra-data",
      environment: "prod",
      path: "/clusters/eu-main",
    });
    // A second render of the same declaration is byte-identical, so drift can compare text.
    expect(renderDataCluster(euMain(), [payMain()])).toEqual(render);
  });
});

describe("parsePigstyInventory", () => {
  it("refuses a hand-written inventory's secrets and unmanaged entries by path", () => {
    const text = [
      "all:",
      "  vars: { version: v4.6.0, pg_admin_password: hunter2-not-a-real-one }",
      "  children:",
      "    pg-meta:",
      "      hosts: { 10.0.0.1: { pg_seq: 1, pg_role: primary } }",
      "      vars:",
      "        pg_cluster: pg-meta",
      "        pg_databases: [{ name: meta }]",
      "        pg_users: [{ name: dbuser_meta, password: also-not-real }]",
    ].join("\n");
    const imported = parsePigstyInventory(text);
    const refused = imported.refused.join("\n");
    expect(refused).toContain("all.vars.pg_admin_password: a secret in the inventory");
    expect(refused).toContain("pg_databases[0]: not declared by a runway resource");
    expect(refused).toContain("pg_users[0].password");
    expect(refused).not.toContain("hunter2");
    expect(refused).not.toContain("also-not-real");
  });

  it("refuses text that is not YAML without echoing it", () => {
    const imported = parsePigstyInventory("all: [unclosed secret-value");
    expect(imported).toEqual({ cluster: null, refused: ["(document): not YAML"] });
  });
});
