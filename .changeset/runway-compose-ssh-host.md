---
"@stackra/runway": minor
---

`stackra deploy` ships a `compose` environment to a Docker host over SSH (STA-3273).

- `targets.compose.hosts.<env>` in the root runway names the environment's host: `address`, the SSH `user`, the host's
  public `hostKey` (the only key the deploy trusts), and optionally `port` (22) and `directory` (`/srv/stackra`). An
  environment with no entry runs on the Docker host the command runs on, as before. `runway validate` fails a host
  keyed by an environment the runway does not declare.
- For such an environment, `ComposeProviderDriver` exports the build folder where the deploy runs, then on the host,
  with the environment's deploy lock held (`<directory>/<project>/<env>/deploy.lock`): reads the host's records back,
  sends the build folder, builds the image with the host's Docker as the SSH user, runs `compose up` with the host's
  secrets file checked by mode and names, and mirrors the records back. Verify asks the probe routes through an SSH
  tunnel; current and promote read the host's `deploys.jsonl`, so a promotion between two hosts needs no `--sha`.
- `stackra runway compose secrets` writes the secrets file onto the runway's host over SSH's standard input (mode
  0600), and `compose build`, `smoke`, `up` and `down` act on that host too. No value is ever an SSH argument or a log
  line, and the deploy never makes the host's user, folder or key: the host's owner prepares them once.
