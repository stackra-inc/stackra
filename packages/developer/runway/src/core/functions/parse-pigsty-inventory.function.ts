/**
 * Stackra file contract:
 * Purpose: `parsePigstyInventory(text)`, the reverse of `renderPigstyInventory` (ADR 0544 decision 4): reads a Pigsty
 *          inventory back into a cluster file's content, so `runway data import` can take over a cluster that was
 *          deployed from a hand-written inventory, and a rendered inventory round-trips
 *          (`renderPigstyInventory(parsePigstyInventory(x))` equals `x` as data). It reads the cluster group (the one
 *          whose vars hold `pg_cluster`): the Pigsty vars Runway writes, the `runway` var with the rest of the file when
 *          present, its hosts (`pg_seq`, `pg_role`, `nodename`), the etcd and infra groups and the global vars.
 * Boundary: pure; it answers data and never throws on content. Every field Runway cannot express is listed in
 *           `refused` by its path, never by its value: a var outside `PIGSTY_INVENTORY.clusterVars`, a global var other
 *           than `version`, `pg_admin_username` and `admin_ip`, any var whose name holds `password` or a secret key (the
 *           value belongs in the vault, decision 7), a `pg_databases` or `pg_users` entry that does not carry Runway's
 *           `managed-by` comment, and each fact a hand-written inventory does not hold (a node's location and class,
 *           the region and its jurisdiction, the admin vault). The take-over waits until `refused` is empty: the
 *           operator moves each item into the cluster file or out of the inventory. Derived `pg_parameters`
 *           (`wal_level`, `archive_timeout`) that equal their derived value are dropped, so they are not read back as
 *           overrides.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 2, 4, 5, 7; Contract: the render test; proposed, STA-3616); Pigsty v4.6.
 */
import { parse } from "yaml";

import { PIGSTY_INVENTORY } from "#core/constants/pigsty-inventory.constant";
import type { ClusterImport } from "#core/types/cluster-import.type";

/** The global vars Runway writes. */
const GLOBAL_VARS = new Set(["version", "pg_admin_username", "admin_ip"]);

/** A var name that names a secret: its value belongs in the vault, never in an inventory. */
const SECRET_VAR = /password|passwd|secret|cipher_pass|s3_key/i;

/** A plain object, or undefined. */
function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** The names of a repository block's keys that hold secrets, by path. */
function secretPaths(value: unknown, path: string): string[] {
  const found: string[] = [];
  const object = record(value);
  if (object === undefined) return found;
  for (const [key, child] of Object.entries(object)) {
    const at = `${path}.${key}`;
    if (SECRET_VAR.test(key))
      found.push(`${at}: a secret in the inventory; move it to the vault (ADR 0544 decision 7)`);
    else found.push(...secretPaths(child, at));
  }
  return found;
}

/**
 * The cluster file content of the inventory's Postgres cluster.
 *
 * @example
 * const { cluster, refused } = parsePigstyInventory(readFileSync("pigsty.yml", "utf8"));
 * if (refused.length > 0) for (const line of refused) console.error(line);
 */
export function parsePigstyInventory(text: string): ClusterImport {
  const refused: string[] = [];
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    // YAML errors quote the text they failed on, which may be a secret: say where, not what.
    return { cluster: null, refused: ["(document): not YAML"] };
  }
  const all = record(record(document)?.["all"]);
  const children = record(all?.["children"]) ?? {};
  const globals = record(all?.["vars"]) ?? {};

  // The Postgres cluster: the group whose vars name `pg_cluster`. One per inventory file.
  const groups = Object.entries(children).filter(
    ([, group]) => record(record(group)?.["vars"])?.["pg_cluster"] !== undefined,
  );
  if (groups.length === 0)
    return { cluster: null, refused: ["all.children: no group sets pg_cluster"] };
  if (groups.length > 1)
    refused.push(
      `all.children: ${groups.length} Postgres clusters; one inventory file per cluster (ADR 0544 decision 2)`,
    );
  const [groupName, groupValue] = groups[0] as [string, unknown];
  const group = record(groupValue) ?? {};
  const vars = record(group["vars"]) ?? {};
  const at = `all.children.${groupName}.vars`;

  for (const name of Object.keys(globals)) {
    if (SECRET_VAR.test(name))
      refused.push(
        `all.vars.${name}: a secret in the inventory; move it to the vault (ADR 0544 decision 7)`,
      );
    else if (!GLOBAL_VARS.has(name))
      refused.push(`all.vars.${name}: not a field of the cluster file`);
  }
  const known = new Set<string>(PIGSTY_INVENTORY.clusterVars);
  for (const name of Object.keys(vars)) {
    if (SECRET_VAR.test(name))
      refused.push(
        `${at}.${name}: a secret in the inventory; move it to the vault (ADR 0544 decision 7)`,
      );
    else if (!known.has(name)) refused.push(`${at}.${name}: not a field of the cluster file`);
  }
  for (const [name] of Object.entries(children))
    if (
      name !== groupName &&
      name !== PIGSTY_INVENTORY.etcdGroup &&
      name !== PIGSTY_INVENTORY.infraGroup
    )
      refused.push(`all.children.${name}: a group Runway does not render`);
  refused.push(...secretPaths(vars["pgbackrest_repo"], `${at}.pgbackrest_repo`));

  // Runway's own part, when the inventory was rendered; a hand-written inventory has none.
  const part = record(vars[PIGSTY_INVENTORY.runwayVar]) ?? {};
  const rendered = Object.keys(part).length > 0;

  // Nodes: from the runway part when present, else from the hosts (location and class must be supplied).
  let nodes = part["nodes"];
  if (!rendered) {
    const hosts = record(group["hosts"]) ?? {};
    nodes = Object.entries(hosts).map(([ip, host], index) => {
      const facts = record(host) ?? {};
      const name = typeof facts["nodename"] === "string" ? facts["nodename"] : `node-${index + 1}`;
      refused.push(
        `nodes.${name}: location and class are not in the inventory; add them to the cluster file`,
      );
      return { name, role: facts["pg_role"] === "primary" ? "primary" : "replica", privateIp: ip };
    });
  }

  // etcd and admin: from the runway part, else from the groups by address.
  let etcd = part["etcd"];
  let admin = part["admin"];
  if (!rendered) {
    const named = new Map<string, string>(
      (nodes as { name: string; privateIp: string }[]).map((node) => [node.privateIp, node.name]),
    );
    const etcdHosts = Object.keys(
      record(record(children[PIGSTY_INVENTORY.etcdGroup])?.["hosts"]) ?? {},
    );
    const infraHosts = Object.keys(
      record(record(children[PIGSTY_INVENTORY.infraGroup])?.["hosts"]) ?? {},
    );
    const adminIp = infraHosts[0];
    etcd = { members: etcdHosts.map((ip) => named.get(ip) ?? (ip === adminIp ? "admin" : ip)) };
    admin = {
      ...(adminIp === undefined ? {} : { node: { name: "admin", privateIp: adminIp } }),
      ...(typeof globals["pg_admin_username"] === "string"
        ? { username: globals["pg_admin_username"] }
        : {}),
    };
    refused.push("region, jurisdiction: not in the inventory; add them to the cluster file");
    refused.push(
      "admin.vault, admin.secrets: not in the inventory; name the vault location and job variables",
    );
    if (adminIp !== undefined)
      refused.push(
        "admin.node: its location and class are not in the inventory; add them to the cluster file",
      );
  }

  // Databases and users: only Runway's own entries come back; a hand-made one must be declared by a runway first.
  for (const [index, entry] of (Array.isArray(vars["pg_databases"])
    ? vars["pg_databases"]
    : []
  ).entries()) {
    const comment = record(entry)?.["comment"];
    if (typeof comment !== "string" || !comment.startsWith("managed-by: runway "))
      refused.push(
        `${at}.pg_databases[${index}]: not declared by a runway resource; declare it, then import again`,
      );
  }
  for (const [index, entry] of (Array.isArray(vars["pg_users"])
    ? vars["pg_users"]
    : []
  ).entries()) {
    const user = record(entry) ?? {};
    if (Object.keys(user).some((key) => SECRET_VAR.test(key)))
      refused.push(
        `${at}.pg_users[${index}].password: a secret in the inventory; move it to the vault (ADR 0544 decision 7)`,
      );
    const name = typeof user["name"] === "string" ? user["name"] : "";
    const grouped = Array.isArray(user["roles"]) && user["roles"].length > 0;
    if (typeof user["comment"] !== "string" && !grouped && !/_[ab]$/.test(name))
      refused.push(
        `${at}.pg_users[${index}]: not declared by a runway resource; declare it, then import again`,
      );
  }

  // Settings: derived parameters equal to their derived value are not overrides.
  const parameters = { ...record(vars["pg_parameters"]) };
  const archiveTimeout = record(part["backup"])?.["archiveTimeoutSeconds"];
  if (parameters["wal_level"] === "logical") delete parameters["wal_level"];
  if (typeof archiveTimeout === "number" && parameters["archive_timeout"] === `${archiveTimeout}s`)
    delete parameters["archive_timeout"];
  const profile =
    typeof vars["pg_conf"] === "string" ? vars["pg_conf"].replace(/\.yml$/, "") : undefined;
  const preload =
    typeof vars["pg_libs"] === "string"
      ? vars["pg_libs"]
          .split(",")
          .map((name) => name.trim())
          .filter((name) => name !== "")
      : undefined;
  const failover = {
    ...(vars["pg_rto"] === undefined ? {} : { rto: vars["pg_rto"] }),
    ...(vars["pg_rpo"] === undefined ? {} : { rpoBytes: vars["pg_rpo"] }),
    ...(part["failsafe"] === undefined ? {} : { failsafe: part["failsafe"] }),
  };

  const cluster: Record<string, unknown> = {
    key: vars["pg_cluster"],
    ...(part["driver"] === undefined ? {} : { driver: part["driver"] }),
    ...(part["pigstyVersion"] === undefined
      ? typeof globals["version"] === "string"
        ? { pigstyVersion: globals["version"] }
        : {}
      : { pigstyVersion: part["pigstyVersion"] }),
    ...(part["region"] === undefined ? {} : { region: part["region"] }),
    ...(part["jurisdiction"] === undefined ? {} : { jurisdiction: part["jurisdiction"] }),
    ...(vars["pg_version"] === undefined ? {} : { version: String(vars["pg_version"]) }),
    nodes,
    admin,
    etcd,
    creation: {
      ...(vars["pg_lc_collate"] === undefined ? {} : { collate: vars["pg_lc_collate"] }),
      ...(vars["pg_lc_ctype"] === undefined ? {} : { ctype: vars["pg_lc_ctype"] }),
      ...(vars["pg_encoding"] === undefined ? {} : { encoding: vars["pg_encoding"] }),
      ...(vars["pg_checksum"] === undefined ? {} : { checksums: vars["pg_checksum"] }),
    },
    ...(vars["pg_vip_enabled"] === undefined ? {} : { vip: vars["pg_vip_enabled"] }),
    ...(part["replication"] === undefined ? {} : { replication: part["replication"] }),
    failover,
    settings: { ...(profile === undefined ? {} : { profile }), overrides: parameters },
    ...(part["pooler"] === undefined ? {} : { pooler: part["pooler"] }),
    extensions: {
      ...(part["allowlist"] === undefined ? {} : { allowlist: part["allowlist"] }),
      ...(preload === undefined ? {} : { preload }),
    },
    ...(part["endpoints"] === undefined ? {} : { endpoints: part["endpoints"] }),
    ...(part["patroniPort"] === undefined ? {} : { patroniPort: part["patroniPort"] }),
    ...(part["hyperdrive"] === undefined ? {} : { hyperdrive: part["hyperdrive"] }),
    ...(part["backup"] === undefined ? {} : { backup: part["backup"] }),
    ...(part["maintenance"] === undefined ? {} : { maintenance: part["maintenance"] }),
    ...(part["monitoring"] === undefined ? {} : { monitoring: part["monitoring"] }),
    ...(part["deletionProtection"] === undefined
      ? {}
      : { deletionProtection: part["deletionProtection"] }),
  };
  return { cluster, refused };
}
