/**
 * Stackra file contract:
 * Purpose: the `stackra/aws-client-options` rule: an AWS SDK v3 client (`new S3Client(...)`, `new KMS(...)`,
 *          `new SecretsManagerClient(...)`) must be built with `awsClientOptions(...)` from @stackra/transport, as the
 *          argument itself or spread into it, so every SDK call has a request timeout, a connection timeout and a cap
 *          on attempts.
 * Boundary: finds the AWS constructors of a file from its imports of `@aws-sdk/client-*`: static import specifiers,
 *           and names destructured from a dynamic `import("@aws-sdk/client-*")` (into a variable, or as the
 *           parameter of a `.then` callback). A name ending in `Command`, `Exception`, `Error`, `Input` or `Output`
 *           is a message or a failure, not a client, and is never checked. Only the constructor call is read: an
 *           options object built elsewhere (`new S3Client(options)`) is reported, so the bound stays visible at the
 *           call. Exempt by path: tests and their doubles, generated code and tooling. No autofix: the timeout's
 *           config field is the author's.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O6: AWS SDK clients, STA-3923).
 */
import type { AstNode } from "#core/types/ast-node.type";
import type { Rule } from "#core/types/rule.type";

/** The paths where an unbounded client is allowed: tests, doubles, generated code and tooling. */
const EXEMPT = [
  /(?:^|[\\/])(?:__tests__|e2e|fixtures|__fixtures__)[\\/]/,
  /\.(?:test|spec|test-d)\.[cm]?[jt]sx?$/,
  /\.fake\.[cm]?[jt]sx?$/,
  /(?:^|[\\/])\.stackra[\\/]/,
  /\.generated\./,
  /(?:^|[\\/])generated[\\/]/,
  /(?:^|[\\/])(?:tools|scripts|\.agents|\.github)[\\/]/,
];

/** An AWS SDK v3 service package. */
const AWS_CLIENT_MODULE = /^@aws-sdk\/client-/;

/** The export names that are not clients. */
const NOT_A_CLIENT = /(?:Command|Exception|Error|Input|Output)$/;

/** The helper whose result must reach the constructor. */
const HELPER = "awsClientOptions";

/** Whether `node` is `import("@aws-sdk/client-*")`, possibly awaited. */
const isAwsImport = (node: AstNode | null | undefined): boolean => {
  const target = node?.type === "AwaitExpression" ? node.argument : node;
  return (
    target?.type === "ImportExpression" &&
    target.source?.type === "Literal" &&
    typeof target.source.value === "string" &&
    AWS_CLIENT_MODULE.test(target.source.value)
  );
};

/** The names an object pattern binds (`{ S3Client, KMS: Kms }` binds `S3Client` and `Kms`). */
const patternNames = (pattern: AstNode | null | undefined): string[] =>
  pattern?.type === "ObjectPattern"
    ? (pattern.properties ?? []).flatMap((property) => {
        const value = property.value as AstNode | undefined;
        return value?.type === "Identifier" && value.name !== undefined ? [value.name] : [];
      })
    : [];

/** The AWS client names `node` binds, when it is one of the import forms this rule reads. */
const boundClients = (node: AstNode): string[] => {
  if (node.type === "ImportDeclaration") {
    const source = node.source?.value;
    if (typeof source !== "string" || !AWS_CLIENT_MODULE.test(source)) return [];
    return (node.specifiers ?? []).flatMap((specifier) =>
      specifier.type === "ImportSpecifier" && specifier.local?.name !== undefined
        ? [specifier.local.name]
        : [],
    );
  }
  // `const { S3Client } = await import("@aws-sdk/client-s3")`
  if (node.type === "VariableDeclarator" && isAwsImport(node.init)) return patternNames(node.id);
  // `import("@aws-sdk/client-kms").then(({ KMS }) => ...)`
  if (
    node.type === "CallExpression" &&
    node.callee?.type === "MemberExpression" &&
    node.callee.property?.name === "then" &&
    isAwsImport(node.callee.object)
  ) {
    const callback = node.arguments?.[0];
    return patternNames(callback?.params?.[0]);
  }
  return [];
};

/** Walks every node under `root`, skipping the `parent` back-links, and hands each to `visit`. */
const walk = (root: AstNode, visit: (node: AstNode) => void): void => {
  visit(root);
  for (const [key, value] of Object.entries(root)) {
    if (key === "parent" || value === null || typeof value !== "object") continue;
    for (const child of Array.isArray(value) ? value : [value])
      if (
        child !== null &&
        typeof child === "object" &&
        typeof (child as AstNode).type === "string"
      )
        walk(child as AstNode, visit);
  }
};

/** Whether `node` is a call of `awsClientOptions(...)`. */
const isHelperCall = (node: AstNode | null | undefined): boolean =>
  node?.type === "CallExpression" &&
  node.callee?.type === "Identifier" &&
  node.callee.name === HELPER;

/** Whether the constructor's first argument is the helper's result, or an object that spreads it. */
const isBounded = (argument: AstNode | undefined): boolean =>
  isHelperCall(argument) ||
  (argument?.type === "ObjectExpression" &&
    (argument.properties ?? []).some(
      (property) => property.type === "SpreadElement" && isHelperCall(property.argument),
    ));

/** Refuses an AWS SDK client built without `awsClientOptions` (ADR 0260 amendment 2026-12-09, decision O6). */
export const AWS_CLIENT_OPTIONS_RULE: Rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require awsClientOptions from @stackra/transport in every AWS SDK client's options, so each SDK call is bounded (ADR 0260 amendment 2026-12-09).",
    },
    messages: {
      unbounded:
        "Build {{client}} with `awsClientOptions({ timeout })` from @stackra/transport, spread into its options, with the timeout from this package's configuration (ADR 0260 amendment 2026-12-09, STA-3923).",
    },
    schema: [],
  },
  create(context) {
    if (EXEMPT.some((pattern) => pattern.test(context.filename))) return {};
    // The file's AWS client names, found once on the program, before any `new` is visited.
    const clients = new Set<string>();
    return {
      Program(program) {
        walk(program, (node) => {
          for (const name of boundClients(node)) if (!NOT_A_CLIENT.test(name)) clients.add(name);
        });
      },
      NewExpression(node) {
        const name = node.callee?.type === "Identifier" ? node.callee.name : undefined;
        if (name === undefined || !clients.has(name) || isBounded(node.arguments?.[0])) return;
        context.report({ node, messageId: "unbounded", data: { client: name } });
      },
    };
  },
};
