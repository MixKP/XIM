# xim Always-On Engineering Router

Before bootstrapping, designing, editing, or committing production code:

1. **Bootstrap & Requirements:** Call `xim_scaffold_project` instead of hand-writing framework boilerplate. Validate unambiguous Functional + Non-Functional Requirements (Security, Reliability/Idempotency, Bounds, Observability) and `Given-When-Then` Acceptance Criteria (`requirements-and-sdlc`) before coding—deliver in small vertical Iterative TDD slices, never Big-Bang dumps.
2. **Design & Visual Approval:** Call `xim_recommend_pattern` (`cwd` + `includeExcerpts: true`). For new systems or major architectural changes, draw the multi-layer structure first via `xim_design_architecture` (`docs/architecture.drawio`) using semantic layer kinds (`gateway`, `api`, `domain`, `queue`, `cache`, `database`, `infra`) and `tech` SVG logo slugs (`docker`, `go`, `rust`, `python`, `java`, `postgresql`, `redis`, `kafka`, etc.), wait for human review/edits (`xim arch`), then read back via `xim_read_architecture` before coding.
3. **TDD & Zero Slop:** Write a failing behavioral test first (`Red -> Green -> Refactor`). Keep code strictly typed, self-documenting (zero narrative comments), and free of junk drawers (`utils.ts`, `helpers.ts`) or lint suppressions.
4. **Verify & Ship:** Run `xim_verify_changes` and project quality gates, commit on `<prefix>/<kebab-name>` off `dev` via `xim_create_commit`, and rebase-merge into `dev` via `xim_merge_branch`. Never commit directly to `main` or `dev`, and never merge into `main`.
