/**
 * Stackra file contract:
 * Purpose: `GEN_ENGINE_FREE_CODES_CODEMOD`, 0.34.0: gen's refusal and warning codes no longer name the service runtime's vendor.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset gen-engine-free-codes (4a9a528).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** Gen's refusal and warning codes are renamed. */
export const GEN_ENGINE_FREE_CODES_CODEMOD: UpgradeCodemod = {
  id: "gen-engine-free-codes",
  version: "0.34.0",
  title: "Gen's encore_* refusal and warning codes are renamed",
  note: "A script that matches a printed gen code must match the new name: encore_actor_unresolved is endpoint_actor_unresolved, encore_app_nested service_app_nested, encore_endpoints_invalid service_endpoints_invalid, encore_host_dependency_missing host_app_dependency_missing, encore_host_tsconfig host_app_tsconfig, encore_name_collision, encore_name_invalid, encore_name_unknown and encore_output_ignored are runtime_name_collision, runtime_name_invalid, runtime_name_unknown and runtime_output_ignored, and encore_typed_query_shape, encore_typed_reserved_field, encore_typed_shape, encore_typed_stream and encore_typed_tsconfig_path are typed_endpoint_query_shape, typed_endpoint_reserved_field, typed_endpoint_shape, typed_endpoint_stream and typed_endpoint_tsconfig_path. No alias is kept. Config keys (encore.endpoints, encore.cluster) and file names keep their spelling.",
  source: "4a9a528, plan A48",
};
