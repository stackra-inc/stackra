/**
 * Stackra file contract:
 * Purpose: `DEV_TOOL_COMMANDS`, the local MCP's own tools as console commands declared `tool`, in the order
 *          `tools/list` shows them: the readers (`app_info`, `manifest`, `routes`, and the dev log's `logs`,
 *          `last_error` and `browser_logs`, STA-2889) first, then the CLI commands an
 *          assistant runs (`new`, `gen`, `validate`, `check`, `verify`, `test`, `typecheck`, `lint`). `serveLocalMcp`
 *          serves them through `toolsOf`, so each tool's schema, hints and handler are its command's.
 * Boundary: data only. A tool the host passes with the same name (a CLI command declared `tool`) replaces the one
 *           here.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode shares one core with the CLI); STA-1966 FR-020; STA-2873.
 */
import type { CommandClass } from "@stackra/console";

import { AppInfoCommand } from "#node/commands/app-info.command";
import { BrowserLogsCommand } from "#node/commands/browser-logs.command";
import { CheckToolCommand } from "#node/commands/check-tool.command";
import { GenToolCommand } from "#node/commands/gen-tool.command";
import { LastErrorCommand } from "#node/commands/last-error.command";
import { LintToolCommand } from "#node/commands/lint-tool.command";
import { LogsCommand } from "#node/commands/logs.command";
import { ManifestCommand } from "#node/commands/manifest.command";
import { NewToolCommand } from "#node/commands/new-tool.command";
import { RoutesCommand } from "#node/commands/routes.command";
import { TestToolCommand } from "#node/commands/test-tool.command";
import { TypecheckToolCommand } from "#node/commands/typecheck-tool.command";
import { ValidateToolCommand } from "#node/commands/validate-tool.command";
import { VerifyToolCommand } from "#node/commands/verify-tool.command";

/** The local MCP's own tool commands. */
export const DEV_TOOL_COMMANDS: readonly CommandClass[] = [
  AppInfoCommand,
  ManifestCommand,
  RoutesCommand,
  LogsCommand,
  LastErrorCommand,
  BrowserLogsCommand,
  NewToolCommand,
  GenToolCommand,
  ValidateToolCommand,
  CheckToolCommand,
  VerifyToolCommand,
  TestToolCommand,
  TypecheckToolCommand,
  LintToolCommand,
];
