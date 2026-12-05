---
"@stackra/runway": minor
"@stackra/gen": minor
---

Compose on one host is the first self-hosted target (loop 1 step 10, STA-3273).

`stackra runway compose build|render|secrets|smoke|up|down` builds the app image and runs it on one Docker host.

- `build` makes the image from the build folder, `.stackra/build/app/`. It installs the pinned production packages,
  runs the runtime engine's image build inside a builder container (the engine is pinned by SHA-256), then builds the
  app image in several stages. The image runs as a non-root user and has a health check on `/healthz`.
- `render` writes `.stackra/deploy/compose/compose.yaml`, with every image pinned, and `roles.sql`.
- `secrets` writes `secrets.env` with mode 0600, from the operator's environment, for every name the plan needs.
- `smoke` boots the image with no network. Without its variables the image must refuse to start; with throwaway
  placeholders it must answer `/healthz`.
- `up` smokes the image, then starts the services in order: Postgres, a one-off that makes the least-privilege app
  and migration roles, the event queue, a one-off migration as the migration role, then the app. The app is published
  on 127.0.0.1, read-only and non-root, with the in-process scheduler.
- `down` stops the project and removes only its own volumes and images.

The pure planners are exported from `@stackra/runway`: `composeDeployOf`, `databaseRolesSqlOf`, `runtimeConfigOf`,
`secretsFileOf`, `composeSecretNamesOf` and the two Dockerfile writers.

`@stackra/gen/node` exports the experimental `experimentalExportBuildFolder`, which writes that build folder: the
runtime folder's engine app without links, exact production pins, the build facts (`stackra-build.json`) and a
migrator. The runtime folder's `tsconfig.json` now maps the engine's `~encore/*` folder, so an image whose service
reads its auth data can start.
