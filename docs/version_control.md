# Version control (Jujutsu)

This repository uses **[Jujutsu](https://jj-vcs.github.io/jj/)** (`jj`) in **colocated** mode: day-to-day work is `jj`, while `.git` remains for GitHub (`origin`) and tools that expect a Git checkout.

Install (Windows):

```powershell
winget install jj-vcs.jj
```

Configure identity once (or rely on Git config — jj reads it when set):

```powershell
jj config set --user user.name "Your Name"
jj config set --user user.email "you@example.com"
```

## Everyday commands

| Task | Command |
|------|---------|
| Status | `jj status` |
| History | `jj log` |
| Diff | `jj diff` |
| Commit all current changes | `jj commit -m "message"` |
| Edit last message only | `jj describe -m "message"` |
| Fetch from GitHub | `jj git fetch` |
| Push `main` to GitHub | `jj git push --bookmark main` |
| Pull (fetch + integrate) | `jj git fetch` then `jj rebase -b main@origin` |

The trunk alias points at `main@origin` (set during `jj git init --colocate`).

## Colocated layout

- `.jj/` — jj metadata (ignored by Git; do not commit)
- `.git/` — Git object store and remotes (updated when you `jj git push` / `fetch`)

You do **not** need `git add` / `git commit` for normal work. Avoid mixing `git commit` and `jj commit` on the same branch without knowing what you are doing.

## Cursor / IDE

Use a Jujutsu-enabled SCM integration if available, or run `jj` in the terminal. Colocated mode keeps the GitHub remote and PR flow unchanged.
