---
"@stackra/testing": minor
"@stackra/runway": minor
"@stackra/cli": minor
"@stackra/infra-observability": minor
---

A production watch for every member app (STA-3695, lifted from Tanel's launch watch). Uptime monitors only say a host
answers; the watch is a read-only Playwright smoke against the live hosts that says the page works, every 15 minutes
and after each deploy.

- `@stackra/testing/e2e` adds the watch:
  - `prodWatchPreset`: the prod config, one project per locale, device and colour scheme (EN and AR, desktop and
    phone, light and dark).
  - `watchFaults`: page errors, first-party console errors, first-party 4xx and 5xx responses, broken images,
    horizontal overflow and empty headings.
  - `blockWrites`: every first-party write is answered in the browser, so production gets nothing.
  - `faultSignature` and `dedupeFaults`: one fault across variants is one alert, and a quieted fault none.
  - `appendFaults`: the findings file. `fileFaults` and `fileFindings` open one issue per fault, and a repeat comments
    on the open one.
  - `linearFaultTracker`: the Linear driver of the `FaultTracker` port.
- `@stackra/runway` reads `observability.prodWatch` (`config`, `environments`, `everyMinutes`, `afterDeploy`):
  - `prodWatchPlan(root, environment)` is the watch of one environment, with `PROD_WATCH_DEFAULTS` filled in
    (production, every 15 minutes, after each deploy).
  - `prodWatchUnits` renders its systemd user timer and service.
  - The root JSON schema lists the block.
- `@stackra/cli`: `stackra deploy` runs the watch once after a deploy of a watched environment. The watch files its own
  faults and never changes the deploy's exit code. The new `stackra prod-watch run --env <environment>` runs it now,
  and `stackra prod-watch units` prints the timer and the cron line.
- `@stackra/infra-observability` accepts the same block, so a runway that declares a watch keeps its monitors.
