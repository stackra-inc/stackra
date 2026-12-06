---
"@stackra/gen": minor
"@stackra/cli": patch
---

BREAKING: gen's refusal and warning codes no longer name the service runtime's vendor, and neither do their messages
(plan item A48). A script that matches a printed code must match the new name:

| Before                           | From 0.34.0                     |
| -------------------------------- | ------------------------------- |
| `encore_actor_unresolved`        | `endpoint_actor_unresolved`     |
| `encore_app_nested`              | `service_app_nested`            |
| `encore_endpoints_invalid`       | `service_endpoints_invalid`     |
| `encore_host_dependency_missing` | `host_app_dependency_missing`   |
| `encore_host_tsconfig`           | `host_app_tsconfig`             |
| `encore_name_collision`          | `runtime_name_collision`        |
| `encore_name_invalid`            | `runtime_name_invalid`          |
| `encore_name_unknown`            | `runtime_name_unknown`          |
| `encore_output_ignored`          | `runtime_output_ignored`        |
| `encore_typed_query_shape`       | `typed_endpoint_query_shape`    |
| `encore_typed_reserved_field`    | `typed_endpoint_reserved_field` |
| `encore_typed_shape`             | `typed_endpoint_shape`          |
| `encore_typed_stream`            | `typed_endpoint_stream`         |
| `encore_typed_tsconfig_path`     | `typed_endpoint_tsconfig_path`  |

Nothing in core matches the old codes, so no alias is kept. The `generated_folder_authored_file` warning's fix no
longer prints the generated folder's name, and `stackra build` in a service says the service runtime builds it at
deploy. Config keys a person writes (`encore.endpoints`, `encore.cluster`, …) and file names keep their spelling.

Upgrade entry: `gen-engine-free-codes`
