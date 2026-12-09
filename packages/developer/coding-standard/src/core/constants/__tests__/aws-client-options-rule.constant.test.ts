/**
 * Stackra file contract:
 * Purpose: rule tests of `stackra/aws-client-options`: an AWS SDK client from a static or a dynamic
 *          `@aws-sdk/client-*` import is reported unless its options are `awsClientOptions(...)` or spread it;
 *          commands, clients from other modules, tests and tooling are not checked.
 * Boundary: test only; runs the rule through oxlint's RuleTester with the runner from @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */
import { describe, it } from "@stackra/testing";
import { RuleTester } from "oxlint/plugins-dev";

import { AWS_CLIENT_OPTIONS_RULE } from "#core/constants/aws-client-options-rule.constant";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { sourceType: "module", parserOptions: { lang: "ts" } },
});

const file = "packages/data/filesystem/src/node/drivers/s3.driver.ts";
const s3 = 'import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";\n';

tester.run(
  "aws-client-options",
  AWS_CLIENT_OPTIONS_RULE as unknown as Parameters<RuleTester["run"]>[1],
  {
    valid: [
      { filename: file, code: `${s3}new S3Client({ ...awsClientOptions({ timeout }), region });` },
      { filename: file, code: `${s3}new S3Client(awsClientOptions({ timeout }));` },
      { filename: file, code: `${s3}new PutObjectCommand({ Bucket, Key });` },
      {
        filename: file,
        code: 'const { KMS } = await import("@aws-sdk/client-kms"); new KMS({ ...awsClientOptions(t) });',
      },
      {
        filename: file,
        code: 'import { QueryClient } from "@tanstack/query-core"; new QueryClient({});',
      },
      { filename: file, code: "new NotificationsClient(transport);" },
      { filename: "packages/a/b/src/node/__tests__/a.test.ts", code: `${s3}new S3Client({});` },
    ],
    invalid: [
      {
        filename: file,
        code: `${s3}new S3Client({ region });`,
        errors: [{ messageId: "unbounded", data: { client: "S3Client" } }],
      },
      {
        filename: file,
        code: `${s3}const options = { region }; new S3Client(options);`,
        errors: [{ messageId: "unbounded", data: { client: "S3Client" } }],
      },
      {
        filename: file,
        code: 'const { ECSClient, RunTaskCommand } = await import("@aws-sdk/client-ecs"); new ECSClient({ region });',
        errors: [{ messageId: "unbounded", data: { client: "ECSClient" } }],
      },
      {
        filename: file,
        code: 'import("@aws-sdk/client-kms").then(({ KMS }) => new KMS({ region }));',
        errors: [{ messageId: "unbounded", data: { client: "KMS" } }],
      },
    ],
  },
);
