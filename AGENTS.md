# buffett-portfolio-dashboard-4

pnpm + Vite+ monorepo. The app is `apps/web` (`@buffett-portfolio-dashboard-4/web`); shared
code goes in `packages/` once it has a second consumer.

`apps/web-rs` is the same app rewritten in Rust (Leptos + Axum); see its README for
setup and commands.

## Commands

- `vp run dev`: start the app
- `vp check`: format, lint, and type-check (`vp check --fix` to auto-fix)
- `vp run -r test`: unit (jsdom) and browser tests
- `vp run -r e2e`: Playwright end-to-end tests
- `vp run ready`: everything CI runs; run it before pushing

## Git workflow

- Keep history linear: rebase, don't merge. Update a branch with
  `git pull --rebase` or `git rebase origin/main`, never `git merge main`.
- Clean up your own branch with `git rebase` (squash fixups, reword commits)
  before asking for review.
- After a rebase, push with `git push --force-with-lease`. Never use
  `git push --force` / `-f`.
- Never rewrite `main` or any branch someone else is working on.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `chore:`, …);
  the `commit-msg` hook enforces it.
