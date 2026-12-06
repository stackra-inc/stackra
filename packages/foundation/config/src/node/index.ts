/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/config (the AWS Secrets Manager, Google Secret Manager and
 *          file secret stores, and the AWS SDK KMS client) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Server only: the two AWS drivers import their AWS SDK client,
 *           an optional peer a host installs only when it binds that driver, on first use; the Google driver calls
 *           the REST API with `fetch` and the `file` driver reads `node:fs`, so neither needs an SDK.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (an entry exists once its folder has a file);
 *                     the STA-347 stand-in barrel decision.
 */
export { AwsSdkKmsClientDriver } from "#node/drivers/aws-sdk-kms-client.driver";
export { AwsSecretsManagerSecretStoreDriver } from "#node/drivers/aws-secrets-manager-secret-store.driver";
export { FileSecretStoreDriver } from "#node/drivers/file-secret-store.driver";
export { GcpSecretManagerSecretStoreDriver } from "#node/drivers/gcp-secret-manager-secret-store.driver";
