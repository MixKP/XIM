# xim Always-On Engineering Router

Before bootstrapping, designing, editing, or committing production code:

1. **Bootstrap:** Call `xim_scaffold_project` instead of hand-writing framework boilerplate.
2. **Design & Idioms:** Call `xim_recommend_pattern` with `taskOrSmell`, `cwd`, and `includeExcerpts: true` to load stack-filtered architecture, GoF patterns, and YAGNI stop-rules in one call.
3. **TDD & Zero Slop:** Write a failing behavioral test first (`Red -> Green -> Refactor`). Keep code strictly typed, self-documenting (zero narrative comments), and free of junk drawers (`utils.ts`, `helpers.ts`) or lint suppressions.
4. **Verify & Ship:** Run `xim_verify_changes` and project quality gates, commit on `<prefix>/<kebab-name>` off `dev` via `xim_create_commit`, and rebase-merge into `dev` via `xim_merge_branch`. Never commit directly to `main` or `dev`, and never merge into `main`.
