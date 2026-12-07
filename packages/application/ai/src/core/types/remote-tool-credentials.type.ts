/**
 * Stackra file contract:
 * Purpose: `RemoteToolCredentials`, how `StreamableHttpRemoteToolSourceDriver` gets the headers that authenticate a
 *          call to one outside MCP server (`authorization: Bearer ...`), at call time.
 * Boundary: a function type. The service passes one that reads the server row's Connection from the integrations
 *           vault (`McpServerConnector#credentials`), so the secret is added here, in the platform process, and never
 *           reaches an agent's sandbox, the model's context, a run record or a refusal. The driver sends the headers
 *           and keeps none of them.
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rule 12: credentials stay in the vault); wave-3 plan Q13 and Q14; STA-3539; STA-3540.
 */
import type { RemoteToolServer } from "#contracts/types/remote-tool-server.type";

/** The authentication headers of one call to `server`, by lowercase name; none for an open server. */
export type RemoteToolCredentials = (
  server: RemoteToolServer,
) => Promise<Readonly<Record<string, string>>>;
