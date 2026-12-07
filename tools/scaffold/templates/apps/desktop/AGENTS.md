# AGENTS — {{PACKAGE}}

{{DESCRIPTION}} Electron desktop app at `apps/{{NAME}}` (`tier:app`), in the programming model v3 shape
(ADR 0294, 0295): `stackra.config.ts` and the root module `src/{{NAME}}.module.ts`. `src/main.ts` and
`src/window-options.ts` are stand-ins for the entry gen writes (STA-339); runtime desktop settings go in
`src/config/desktop.config.ts` (ADR 0281).

- The renderer never gets Node: `contextIsolation` and `sandbox` stay on, `nodeIntegration` off
  (`src/window-options.ts` and its test).
- Hardware and OS access live in the main process; expose them to the renderer through a narrow preload bridge only
  when a feature needs it.
- Signing identities, notarisation credentials and the update feed come from the release pipeline and sops;
  never put them in `electron-builder.yml`.
- Versions only via `catalog:desktop` and the other catalogs, or `workspace:*`.
- Tasks: `dev`, `start`, `build`, `package`, `typecheck`, `test`, `lint`, `format`, `format:check`, `clean`.

## PII

| Data  | Where | Handling |
| ----- | ----- | -------- |
| None. | —     | —        |
