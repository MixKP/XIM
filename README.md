# xim

Configurable anti-slop software engineering knowledge base (**28 playbooks**, **89 rules**), Stdio MCP server (**6 tools**), front-door AI skill (`skills/xim/SKILL.md`), and CLI (`xim`) built with Hexagonal Clean Architecture in TypeScript.

## Why `xim`

- **Token-Minimal & Stack-Aware Guidance**: `xim_recommend_pattern` auto-detects the active project's languages and frameworks from repository manifests, filters out foreign idioms, and returns the exact minimal `slugs` to read. `xim_get_knowledge` strips YAML frontmatter and fetches playbooks in a single batch call.
- **Zero-Token Deterministic Tools**: Replace multi-turn LLM shell loops and hand-written boilerplate slop with single-call MCP tools:
  - `xim_scaffold_project` delegates new project setup (`single-repo`, `monorepo`, `monorepo-member`, `multi-repo`) to official non-interactive ecosystem CLIs (`vite`, `nextjs`, `angular`, `nestjs`, `hono`, `turborepo`, `pnpm-monorepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`) and initializes `main -> dev` Git topology.
  - `xim_create_commit` creates validated Conventional Commits in one call while blocking direct commits to `main` and `dev`.
  - `xim_merge_branch` performs worktree-safe linear `git rebase dev` + `git merge --ff-only` into `dev` (supporting parallel sub-agents) while keeping `dev -> main` strictly human-reviewed.
- **Anti-Slop, TDD & Zero Technical Debt**: Enforces Think-Before-Write pre-flight checks, Red -> Green -> Refactor TDD, self-documenting code (zero narrative comments), zero `any` / unsafe casts, and strict layer boundaries.

## Quick Start

```bash
git clone https://github.com/MixKP/XIM.git
cd XIM
npm install
npm run build
npm run check
npm test
```

Link `xim` globally during local development and verify your setup:

```bash
npm link
xim doctor
```

### Install Into AI Clients (`xim init`)

`xim init` configures both the MCP server and the front-door `skills/xim/SKILL.md` for Antigravity, Claude Code, and Cursor:

```bash
# Preview changes without writing files
xim init --dry-run --target antigravity,claude-code,cursor

# Install into the current project (default scope)
xim init --scope project --target antigravity

# Install globally for your user profile
xim init --scope global --target antigravity,claude-code,cursor

# Generate a customizable xim.config.json in any project
xim init --init-config
```

## MCP Tools

| Tool                    | Purpose                                                                                             | Token-Saving Design                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `xim_scaffold_project`  | Bootstrap `single-repo`, `monorepo`, `monorepo-member`, or `multi-repo` projects via official CLIs. | Delegates to official non-interactive CLIs instead of generating boilerplate from scratch. |
| `xim_recommend_pattern` | Match tasks/code smells to Macro Architecture, GoF Patterns, Principles, and stack-specific idioms. | Auto-detects project stack (`cwd`), filters foreign idioms, returns minimal `slugs`.       |
| `xim_get_knowledge`     | Fetch one or more playbooks by slug.                                                                | Batch reads in one call with YAML frontmatter stripped by default.                         |
| `xim_list_knowledge`    | Browse or search available playbooks by query, core flag, category, or tag.                         | Returns compact index metadata only.                                                       |
| `xim_create_commit`     | Branch off `dev`, stage files, validate Conventional Commits, and commit.                           | Replaces multi-turn `git status` / `git add` / `cz` shell loops with one call.             |
| `xim_merge_branch`      | Rebase a `feat/*` or `fix/*` branch onto `dev` and fast-forward merge into `dev`.                   | Worktree-safe linear merge with auto-abort on conflict; blocks merging into `main`.        |

## CLI Reference

```bash
# Verify config, playbook frontmatter health, active project stack, and build
xim doctor [--cwd <dir>] [--config <path>]

# Configure AI clients (Antigravity, Claude Code, Cursor)
xim init [--scope project|global] [--target a,b] [--dry-run] [--init-config]

# Bootstrap a new project via official non-interactive CLIs
xim scaffold --name my-app --preset vite --template react-ts --dry-run
xim scaffold --name my-workspace --topology monorepo --preset pnpm-monorepo \
  --member apps/web:vite:vue-ts --member apps/api:nestjs --dry-run
xim scaffold --name my-platform --topology multi-repo \
  --member web:vite:react-ts --member api:spring-boot --dry-run

# List or search playbooks
xim list [query] [--core] [--category <cat>] [--tag <tag>]

# Print a playbook in full
xim get design-pattern-selector

# Create a Conventional Commit in one call (blocks direct commits to main/dev)
xim commit --type feat --scope auth --branch feat/oauth-login --subject "add oauth login flow"

# Rebase-merge a completed branch into dev
xim merge --branch feat/oauth-login --delete-branch

# Start the Stdio MCP server
xim mcp [--config <path>]
```

## Knowledge Base (28 Playbooks)

- **Core Guardrails & Routers (7)**: `anti-slop-guardrails`, `engineering-principles`, `design-pattern-selector`, `clean-code-architecture`, `naming-conventions`, `tdd-and-testing`, `git-workflow`
- **Architecture & Principles (3)**: `architectural-styles`, `oop-and-functional-principles`, `component-and-system-principles`
- **GoF Design Patterns — All 22 Refactoring.Guru Patterns (3)**: `creational-patterns`, `structural-patterns`, `behavioral-patterns`
- **Languages (5)**: `typescript-best-practices`, `java-best-practices`, `python-best-practices`, `go-best-practices`, `rust-best-practices`
- **Frameworks (8)**: `vue-best-practices`, `angular-best-practices`, `react-nextjs-best-practices`, `nestjs-best-practices`, `express-hono-best-practices`, `spring-boot-best-practices`, `fastapi-best-practices`, `go-http-frameworks-best-practices`
- **Bootstrap & Technical Debt (2)**: `project-bootstrap`, `technical-debt-management`

## Architecture & Git Workflow

### Hexagonal Clean Architecture

```text
src/
├── domain/     # Pure domain models, ports, and validation rules (zero node:* or I/O imports)
├── adapters/   # Filesystem, Git CLI, config loader, stack detector, installers, and scaffolders
├── mcp/        # Stdio MCP server and 6 MCP tool adapters
├── cli/        # CLI router and 8 commands (depends only on domain ports, zero adapters/ imports)
└── bin.ts      # Composition Root wiring concrete adapters into CLI and MCP commands
```

### Git Rebase-Merge & Parallel Sub-Agent Workflow

1. Always branch `feat/*`, `fix/*`, `refactor/*`, or `docs/*` from `dev` — never commit directly to `main` or `dev`.
2. When multiple sub-agents work in parallel, isolate each writer in its own working tree off `dev` (`git worktree` / shared workspace).
3. Commit via `xim_create_commit` (`xim commit`), then rebase and fast-forward merge into `dev` via `xim_merge_branch` (`xim merge`).
4. Keep `dev -> main` strictly human-reviewed via Pull Request (**Rebase and merge**).

## Configuration (`xim.config.json`) & Custom Playbooks

Edit `xim.config.json` (with IDE autocomplete via `xim.config.schema.json`) to customize:

- **`knowledgeDirs`**: Add personal or project-specific Markdown folders. Later directories override earlier slugs.
- **`defaultTargets` & `defaultScope`**: Control what `xim init` configures by default.
- **`targets`**: Enable/disable or customize paths for `antigravity`, `claude-code`, `cursor`, or add any new AI client without changing TypeScript code.
- **`mcpCommand`**: Switch between `"local-node"`, `"global-bin"`, `"npx"`, or `"custom"`.
- **`antiSlop.corePlaybooks`**: Choose which playbooks are marked as core guardrails.
- **`gitWorkflow`**: Configure `mainBranch`, `devBranch`, allowed `branchPrefixes`, protected-branch guardrails, and Commitizen validation.

To add a new playbook, drop a `kebab-case.md` file with YAML frontmatter into `knowledge/` (or any directory in `knowledgeDirs`). Both the CLI and MCP tools discover it automatically with zero code changes.
