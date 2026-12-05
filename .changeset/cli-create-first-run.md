---
"@stackra/cli": minor
---

`stackra create` makes an app that is right on day one:

- It starts the git repository before the install, so the install's hook step finds `.git` and the app has its git
  hooks before its first commit. When the install left none, it runs the app's own `lefthook install`; if that fails
  too, the next steps name the command.
  The first commit therefore runs the app's pre-commit and commit-msg hooks (format, lint, secret scan, spelling, the
  message check), as every later commit does; `--no-check` does not skip them. If they refuse it, `create` says so
  and names the commit to run again.
- It formats what it and `stackra gen` wrote with the app's own `format` script before the first commit, so a name the
  rename put into a table keeps the app's own `format:check` passing. A failed format only warns.
- The rename runs in one pass: a name or scope that holds the starter's placeholder (`acme2-shop`) comes out as itself.
- The app's spelling list learns its name, product key and scope, so a scope that is no dictionary word passes the
  app's own spelling check.
- It asks for a one-line description, a licence (`UNLICENSED`, `MIT` or `ISC`), an author and a repository (a GitHub
  handle, `owner/repo` or a git URL), each also a flag (`--description`, `--license`, `--author`, `--repository`), and
  writes them into the root `package.json` (with `homepage` and `bugs` for a GitHub repository, a browser link
  included) and the licence file. An author given for an open licence becomes its copyright holder, and a new licence
  also updates the root `NOTICE`. Every default keeps what the starter ships, so a run with no terminal asks nothing
  it requires.
- It records the app's npm scope as `stackra.scope` in the root `package.json`, and `stackra new` names a new member
  under that scope when `--scope` is not given. Repositories without `stackra.scope` are named as before.
- The next steps are the app's own scripts (`pnpm run doctor`, not `stackra doctor`) and name no engine.
- It renders `.claude/launch.json` and the `dev: …` tasks of `.vscode/tasks.json` from the app's own runways right
  after writing the files, as `stackra gen` does.

`stackra gen` (and the launch file check of `stackra validate`) now writes one more server when the repository has a
service and its root runway's `dev` environment names `infra.gateway.port`: `<project>-api`, the app's `pnpm run dev`
on that port. A services-only app used to get an empty launch file, so Claude Code found no server to start.
Repositories without a dev gateway port keep their files as they are.
