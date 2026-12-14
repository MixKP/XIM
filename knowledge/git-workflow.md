---
title: Git Branching, PR Promotion & Zero-Token Commit Workflow
category: workflow
tags: [git, branch, pr, commit, commitizen, token-saving, workflow]
summary: Branch feat/<name> from dev, commit in one call via xim_create_commit, PR to dev first, verify dev, then PR to main.
isCore: true
---

# Git Branching, PR Promotion & Zero-Token Commit Workflow

Follow this Git workflow on every feature or fix to keep `main` stable and avoid burning LLM tokens on repetitive shell git commands.

## 1. Branch Topology (`main` <- `dev` <- `feat/<feature-name>`)

- **`main`**: Production-ready, verified releases only. Never commit directly to `main`.
- **`dev`**: Integration branch where finished features are merged and verified together. Never commit directly to `dev`.
- **Feature branches**: Always branch from `dev` using `<prefix>/<kebab-case-name>`:
  - `feat/<feature-name>` (new capability)
  - `fix/<bug-name>` (bug fix)
  - `refactor/<area>` (internal cleanup)
  - `docs/<topic>`, `test/<area>`, `chore/<task>`

## 2. Zero-Token Commit Rule (`xim_create_commit`)

- Do **not** waste multiple LLM turns running `git status`, `git add`, `cz`, and `git log` in the terminal—each extra turn re-sends the full context and pulls noisy hook output into the prompt.
- Call **`xim_create_commit`** once with:
  - `type`, optional `scope`, `subject` (short imperative lowercase, no trailing period), optional `body`/`footer`/`isBreaking`
  - `branch: "feat/<feature-name>"` if not yet switched off `dev`
  - `cwd` pointing to the repository root
- The tool enforces branch protection (`main`/`dev`), validates Conventional Commits (and `cz check` when installed), runs pre-commit ESLint + Prettier hooks silently, and returns a single-line receipt:
  `ok <sha> [feat/<feature-name>] feat(scope): subject (N files)`

## 3. Two-Stage Pull Request Promotion (`feat/* -> dev -> main`)

1. **Stage 1 (`feat/<feature-name>` -> `dev`)**:
   - Confirm quality gates (`typecheck`, `lint`, `format`, `test`) pass.
   - Push `feat/<feature-name>` and open a Pull Request targeting **`dev`**.
2. **Stage 2 (`dev` -> `main`)**:
   - Review and verify the integrated state on **`dev`**.
   - Only after `dev` is verified clean, open a promotion Pull Request from **`dev`** into **`main`**.
