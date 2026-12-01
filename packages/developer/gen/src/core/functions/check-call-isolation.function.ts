/**
 * Stackra file contract:
 * Purpose: `checkCallIsolation`, the gen check `call_isolation_missing`: a service that owns tenant rows
 *          (`ownsScopedRows`) must have a `CallIsolation` driver to bind, an own driver or a declared package's table
 *          (`@stackra/tenancy` ships `CallIsolationDriver`). Without one the pipeline runs `handle` outside the tenant
 *          transaction, `app.tenant_id` is never set and the forced row-level policy refuses every write and hides
 *          every row.
 * Boundary: pure; reads the IR only. The service reaches the port through `pipelinePorts`; this check only says when
 *           no driver can answer it. Staged (`STAGED_REFUSAL_CODES`): a warning until gen runs strict, then a refusal.
 *           Either way the runtime stays closed, since the policy hides every row from an unisolated call.
 * Runtime: isomorphic
 * Governing contract: ADR 0239 (decision 1); ADR 0495 (decisions 1 to 3); ADR 0263 (gen writes the wiring);
 *                     STA-2807.
 */
import { ownsScopedRows } from "#core/functions/owns-scoped-rows.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The finding of the isolation check: none, or one for the service.
 *
 * @param ir - the member read by discovery.
 * @example
 * checkCallIsolation(notesIrWithoutTenancy).map((error) => error.code); // ["call_isolation_missing"]
 */
export function checkCallIsolation(ir: MemberIR): GenError[] {
  if (!ownsScopedRows(ir)) return [];
  const own = ir.classes.some(
    (declared) =>
      declared.kind === "driver" &&
      declared.abstract !== true &&
      declared.partner?.name === "CallIsolation",
  );
  const shipped = [
    ...ir.dependencies.map(({ manifest }) => manifest),
    ...(ir.contractsDependencies ?? []).map(({ manifest }) => manifest),
  ].some(
    (manifest) =>
      manifest.kind !== "app" &&
      (manifest.drivers ?? []).some(
        (driver) =>
          driver.key === "actions.CallIsolation" &&
          Object.keys((driver["classes"] ?? {}) as Record<string, unknown>).length > 0,
      ),
  );
  if (own || shipped) return [];
  return [
    {
      code: "call_isolation_missing",
      file: "package.json",
      line: 0,
      column: 0,
      subject: ir.package,
      message: `${ir.package} owns tenant rows, but no declared package ships a CallIsolation driver, so its calls run outside the tenant transaction and the row-level policy refuses every write`,
      fix: "add @stackra/tenancy (with @stackra/database and @stackra/scope) to the service's dependencies, so gen binds its CallIsolationDriver",
    },
  ];
}
