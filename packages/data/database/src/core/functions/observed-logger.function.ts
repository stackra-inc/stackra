/**
 * Stackra file contract:
 * Purpose: `observedLogger(options, observers, logger)`, the MikroORM logger every connection of this package uses: for
 *          every statement the ORM runs, a count in each running `QueryTally` frame (by normalised shape) and a
 *          `QuerySample` handed to each `QueryObserver`; and MikroORM's own output (its `debug` statement log and its
 *          discovery, deprecation, warning and error messages) written through the `Logger` port (@stackra/logger), so
 *          the logger's redaction, levels and exporters apply. Nothing is ever written to the console.
 * Boundary: internal to this package's drivers (`loggerFactory`), the Postgres (`./node`) and Hyperdrive (`./worker`)
 *           ones alike, so it lives in core: it imports no Node built-in but `AsyncLocalStorage` (via `QUERY_TALLY`).
 *           MikroORM calls `logQuery` after every statement whatever the debug mode, so counting does not depend on
 *           it. Under `debug` a statement is logged as `database.query` with its normalised shape only (`statementShape`:
 *           literals and bound values become `?`), never the SQL MikroORM would print with its parameters. MikroORM's
 *           `writer` (console by default) is never used: with no `Logger` the output is dropped. A context without a
 *           statement is neither logged nor counted. Transaction control (`begin`, `commit`, `rollback`, `savepoint`,
 *           `release`, `set`) is not counted or observed. An observer or a logger that throws is ignored: telemetry
 *           never fails a query.
 * Runtime: node
 * Governing contract: data-layer gaps scale-performance 7 and 8 (stackra-282, STA-1400); ADR 0097 (MikroORM only here);
 *                     ADR 0147 (amendment 2026-12-09, STA-3957: ORM output goes through the logger, never the console).
 */
import { DefaultLogger } from "@mikro-orm/core";
import type {
  LogContext,
  Logger as OrmLogger,
  LoggerNamespace,
  LoggerOptions,
} from "@mikro-orm/core";
import type { Logger } from "@stackra/contracts";

import type { QueryObserver } from "#contracts/ports/query-observer.port";
import type { QuerySample } from "#contracts/types/query-sample.type";
import { ORM_LOG_EVENTS } from "#core/constants/orm-log-events.constant";
import { QUERY_TALLY } from "#core/constants/query-tally.constant";
import { statementShape } from "#core/functions/statement-shape.function";

/** Transaction control, which is not a query of the work. */
const CONTROL = new Set(["begin", "start", "commit", "rollback", "savepoint", "release", "set"]);

/** ANSI colour codes MikroORM's highlighter may put in a message. */
// oxlint-disable-next-line no-control-regex -- reason: the escape character is what an ANSI code starts with
const ANSI = /\u001B\[[\d;]*m/g;

/** Calls `write`, ignoring a failure: a broken logger never fails a query. */
function safely(write: () => void): void {
  try {
    write();
  } catch {
    // Telemetry lost, never a failed query.
  }
}

/**
 * The observed logger.
 *
 * @param options - MikroORM's logger options (its debug mode); its `writer` is replaced, never used.
 * @param observers - told about every statement, with its normalised shape and duration.
 * @param logger - where the ORM's output goes (debug statements and its own messages); dropped when absent.
 * @example
 * MikroORM.init({ ..., loggerFactory: (options) => observedLogger(options, observers, logger) });
 */
export function observedLogger(
  options: LoggerOptions,
  observers: readonly QueryObserver[],
  logger?: Logger,
): OrmLogger {
  // The ORM's own messages go to the Logger port, at its level; the console writer is never reached.
  const orm = new DefaultLogger({ ...options, writer: () => undefined });
  const message = (
    level: "debug" | "warn" | "error",
    namespace: LoggerNamespace | string,
    text: string,
    context?: LogContext,
  ): void => {
    if (logger === undefined || !orm.isEnabled(namespace as LoggerNamespace, context)) return;
    safely(() =>
      logger[level](ORM_LOG_EVENTS.message, { namespace, message: text.replaceAll(ANSI, "") }),
    );
  };
  orm.log = (namespace, text, context) => message("debug", namespace, text, context);
  orm.warn = (namespace, text, context) => message("warn", namespace, text, context);
  orm.error = (namespace, text, context) => message("error", namespace, text, context);
  orm.logQuery = (context: LogContext): void => {
    // A context without a statement has nothing to log or count.
    const { query } = context;
    if (query === undefined) return;
    const { statement, verb, table } = statementShape(query);
    const rows = context.results ?? context.affected;
    const sample: QuerySample = Object.freeze({
      statement,
      verb,
      ...(table === undefined ? {} : { table }),
      durationMs: context.took ?? 0,
      ...(rows === undefined ? {} : { rows }),
      failed: context.level === "error",
      replica: context.connection?.type === "read",
    });
    // `debug`: the shape only, never the statement with its values (what the console logger printed).
    if (logger !== undefined && orm.isEnabled("query", context))
      safely(() =>
        sample.failed
          ? logger.error(ORM_LOG_EVENTS.query, { ...sample })
          : logger.debug(ORM_LOG_EVENTS.query, { ...sample }),
      );
    if (CONTROL.has(verb)) return;
    for (let tally = QUERY_TALLY.getStore(); tally !== undefined; tally = tally.parent) {
      tally.queries += 1;
      tally.shapes.set(statement, (tally.shapes.get(statement) ?? 0) + 1);
    }
    for (const observer of observers)
      try {
        observer.observe(sample);
      } catch {
        // An observer's failure is telemetry lost, never a failed query.
      }
  };
  return orm;
}
