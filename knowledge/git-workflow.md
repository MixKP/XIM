---
title: Git Branching, Rebase-Merge & Parallel Sub-Agent Workflow
category: workflow
tags:
  [git, branch, rebase, merge, pr, worktree, subagent, commit, commitizen, token-saving, workflow]
summary: Branch feat/* or fix/* from dev, commit via xim_create_commit, rebase-merge into dev via xim_merge_branch (worktree-safe for parallel subagents), and reserve dev -> main for human review.
isCore: true
patterns:
  - patternName: Rebase & Fast-Forward Merge into dev
    classification: Workflow Pattern
    problemSignals:
      [git merge, rebase, dev branch, feature branch, merge conflict, pr merge, branch promotion]
    whenToUse: After finishing and verifying any feat/*, fix/*, or refactor/* branch so dev maintains linear, conflict-resolved history.
    stopRule: Never let an AI agent merge dev into main automatically; always stop at dev for human review and release promotion.
  - patternName: Parallel Sub-Agent Worktree Isolation
    classification: Workflow Pattern
    problemSignals:
      [
        parallel subagent,
        multiple features,
        concurrent agent,
        worktree,
        branch conflict,
        split work,
      ]
    whenToUse: When dividing multiple independent features across parallel sub-agents working on the same repository simultaneously.
    stopRule: Never run two concurrent file-writing sub-agents inside the same working tree checkout; isolate each in its own worktree or shared workspace branch off dev.
---

# Git Branching, Rebase-Merge & Parallel Sub-Agent Workflow

Follow this Git workflow on every feature or fix to keep `main` stable, keep `dev` linear and conflict-free across concurrent work, and avoid burning LLM tokens on repetitive shell git commands.

## 1. Branch Topology (`main` <- `dev` <- `feat/* | fix/* | refactor/*`)

- **`main`**: Production-ready, human-verified releases only. Never commit directly to `main`, and never auto-merge `dev` into `main` from an AI agent.
- **`dev`**: Integration branch where finished features are rebased and merged together. Never commit directly to `dev`.
- **Feature & Fix branches**: Always branch **from `dev`** using `<prefix>/<kebab-case-name>`:
  - `feat/<feature-name>` (new capability)
  - `fix/<bug-name>` (bug fix)
  - `refactor/<area>` (internal cleanup)
  - `docs/<topic>`, `test/<area>`, `chore/<task>`

## 2. Single-Call Commit (`xim_create_commit`)

- Do **not** waste multiple LLM turns running `git status`, `git add`, `cz`, and `git log` in the terminal—each extra turn re-sends the full context and pulls noisy hook output into the prompt.
- Call **`xim_create_commit`** once with:
  - `type`, optional `scope`, `subject` (short imperative lowercase, no trailing period), optional `body`/`footer`/`isBreaking`
  - `branch: "feat/<feature-name>"` if not yet switched off `dev`
  - `cwd` pointing to the repository or worktree root
- The tool enforces branch protection (`main`/`dev`), guarantees new branches root at `dev`, validates Conventional Commits (and `cz check` when installed), runs pre-commit ESLint + Prettier hooks silently, and returns a single-line receipt:
  `ok <sha> [feat/<feature-name>] feat(scope): subject (N files)`

## 3. Immediate Rebase-Merge into `dev` (`xim_merge_branch`)

Do **not** leave finished feature branches dangling unmerged, and do **not** create criss-cross merge bubbles without rebasing first:

1. Confirm quality gates (`typecheck`, `lint`, `format`, `test`) pass cleanly on the feature branch.
2. Call **`xim_merge_branch`** (or CLI `xim merge`) once:
   - Rebases `feat/<name>` cleanly onto the latest `dev` (`git rebase dev`).
   - If a true code conflict occurs, automatically runs `git rebase --abort` (leaving no broken half-rebased state) and returns the exact conflicting file list.
   - Fast-forward merges the rebased branch into `dev` (`git merge --ff-only <branch>`), producing linear history identical to GitHub's **Rebase and merge** PR strategy.
   - Returns a single-line receipt: `ok <sha> [feat/<name> -> dev] rebased & merged (N commits)`.
3. On repositories using GitHub Pull Requests against `origin`, push the rebased branch (`git push --force-with-lease`) and merge the PR targeting **`dev`** using **Rebase and merge** (`gh pr merge --rebase`).

## 4. Parallel Sub-Agent Execution Protocol

When splitting multiple features across parallel sub-agents at the same time:

1. **Isolate Every Concurrent Writer**: Give each sub-agent its own isolated working tree off `dev`—either via Antigravity `Workspace: "share"` or `git worktree add -b feat/<slice> <worktree-dir> dev`. Never run two concurrent writers in the same working tree checkout.
2. **Partition by Vertical Slice**: Assign non-overlapping modules or feature slices so sub-agents rarely edit the same lines.
3. **Sequential Rebase-Merge into `dev`**: As each sub-agent finishes and passes checks, call **`xim_merge_branch`**:
   - Sub-agent 1 fast-forwards `dev` (`C0 -> C1`).
   - Sub-agent 2 automatically rebases its `feat/<slice-2>` onto the updated `dev` (`C1 -> C2'`) and fast-forwards `dev` even across linked worktrees—without hitting `fatal: 'dev' is already used by worktree`.

## 5. Human-Gated Promotion to `main` (`dev` -> `main`)

- **Agents stop at `dev`.** `xim_merge_branch` strictly targets `dev` and never merges into `main`.
- After reviewing the integrated state on **`dev`**, the human developer performs the final Pull Request **Rebase and merge** from **`dev`** into **`main`**.
