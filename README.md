# xim

[![CI](https://github.com/MixKP/XIM/actions/workflows/ci.yml/badge.svg)](https://github.com/MixKP/XIM/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](https://nodejs.org)

MCP tools and skill for developing software like a software engineer.

Instead of letting AI generate ad-hoc code, `xim` guides agents through a real software engineering workflow: bootstrap projects with official CLIs, design around Clean Architecture and GoF patterns, follow stack conventions, write tests first (TDD), and ship through linear `dev -> main` Git branches.

## Install

```bash
npm install -g @mixkp/xim
# or run directly via npx without global install:
npx -y @mixkp/xim setup --portable
# or install directly from GitHub:
npm install -g github:MixKP/XIM
```

From a local clone:

```bash
git clone https://github.com/MixKP/XIM.git
cd XIM
npm install
npm link
```

Configure MCP, `SKILL.md`, and always-on rules for your editor:

```bash
xim setup
xim setup cursor --portable
xim setup claude windsurf --global
xim doctor
```

## CLI (Human-Friendly & AI-Compatible)

Run `xim help` for a categorized overview, or `xim help <command>` / `xim <command> --help` for options and examples.

| Command                         | Aliases                   | Description                                                                                |
| ------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `xim setup [client]`            | `init`                    | Connect `xim` to Antigravity, Claude Code, Cursor, or Windsurf (`--portable`, `--global`)  |
| `xim create <name> [stack]`     | `new`, `scaffold`         | Create a new project (`react`, `vue`, `nextjs`, `nestjs`, `go`, `python`, `rust`, `ts`)    |
| `xim arch [open\|show\|import]` | `architecture`, `diagram` | Open local draw.io popup studio with your project architecture auto-imported & live-synced |
| `xim ask "<question>"`          | `recommend`               | Get stack-aware architecture, GoF pattern, and YAGNI advice (`--full`)                     |
| `xim guides [search]`           | `list`                    | Browse or filter available engineering playbooks (`--core`, `--category`, `--tag`)         |
| `xim read <guide>`              | `get`                     | Read a playbook or section (`xim read typescript`, `--section`, `--raw`)                   |
| `xim check`                     | `verify`                  | Scan Git diffs & untracked files for anti-slop, secrets, and layer violations              |
| `xim commit "<message>"`        | `save`                    | Save a clean Conventional Commit on a feature/fix branch (`-b feat/name`)                  |
| `xim merge [branch]`            | `ship`                    | Rebase onto `dev` and fast-forward merge (`-d` to delete branch)                           |
| `xim worktree <branch>`         | —                         | Create or reuse an isolated branch folder off `dev`                                        |
| `xim doctor`                    | `status`                  | Check config, playbook frontmatter health, detected stack, and build                       |
| `xim mcp`                       | —                         | Start the Stdio MCP server (Tools, Resources & Prompts)                                    |
| `xim help [command]`            | `--help`, `-h`            | Show grouped command overview or detailed per-command help                                 |

### Quick Examples

```bash
xim setup                              # Check required tools, then interactively pick editor & scope
xim create my-app                      # Interactive wizard: Full-Stack (FE + BE), Frontend, or Backend
xim create my-app react+nestjs         # One-line Full-Stack monorepo (apps/web + apps/api)
xim create my-app vue+spring-boot --multi-repo
xim create my-app react --pm pnpm
xim arch                               # Open draw.io popup studio with SVG tech logos & auto-import
xim arch show                          # Print parsed architecture layers, edges & Mermaid preview
xim ask "multiple payment providers" --full
xim read typescript --section "Discriminated Unions"
xim check
xim save "add user login" -b feat/login
xim ship -d
```

Supported presets: `vite`, `nextjs`, `angular`, `nestjs`, `hono`, `turborepo`, `pnpm-monorepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`.

## MCP Tools, Resources & Prompts

| Tool                      | Description                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `xim_scaffold_project`    | Bootstrap a project or workspace using official non-interactive CLIs                                                |
| `xim_design_architecture` | Generate an auto-laid-out `docs/architecture.drawio` (and optional browser studio) for human approval before coding |
| `xim_read_architecture`   | Parse `docs/architecture.drawio` back into compact layers, components, edges, and boundary warnings                 |
| `xim_recommend_pattern`   | Match a task or code smell to architecture, GoF patterns, and detected stack guides (supports `includeExcerpts`)    |
| `xim_get_knowledge`       | Fetch one or more playbooks or targeted `sections` in a single batch                                                |
| `xim_list_knowledge`      | Browse or filter available playbooks                                                                                |
| `xim_verify_changes`      | Scan staged, unstaged, and untracked Git changes for anti-slop, secrets, and layer violations                       |
| `xim_doctor`              | Diagnose `xim` configuration, playbook health, and detected workspace stack                                         |
| `xim_prepare_worktree`    | Create or reuse an isolated Git worktree branched from `dev` for parallel sub-agents                                |
| `xim_create_commit`       | Create a validated Conventional Commit (blocks direct commits to `main`/`dev` and secret files)                     |
| `xim_merge_branch`        | Rebase onto `dev` and fast-forward merge (worktree-safe)                                                            |

- **MCP Resources:** `xim://playbooks/core` and `xim://playbooks/{slug}` (with slug autocompletion)
- **MCP Prompts:** `xim-plan-requirements`, `xim-tdd-feature`, `xim-fix-bug`, `xim-architecture-review`
- **Client Targets (`xim init`):** `antigravity`, `claude-code`, `cursor`, `windsurf`

## Playbooks

- **Core**: `requirements-and-sdlc`, `anti-slop-guardrails`, `engineering-principles`, `design-pattern-selector`, `clean-code-architecture`, `naming-conventions`, `tdd-and-testing`, `git-workflow`
- **Architecture & Principles**: `architectural-styles`, `software-design-and-modeling`, `database-sql-nosql-best-practices`, `postgresql-best-practices`, `cloud-aws-and-data-interchange`, `oop-and-functional-principles`, `component-and-system-principles`, `data-structures-and-algorithms`, `data-science-and-ai-engineering`
- **GoF Design Patterns**: `creational-patterns`, `structural-patterns`, `behavioral-patterns`
- **Languages & UI**: `typescript`, `javascript`, `html`, `css-styling`, `ui-components-and-howto-recipes` (`howto`), `java`, `kotlin`, `csharp-dotnet`, `python`, `go`, `rust`, `c-cpp`, `php`, `bash-shell` (`<lang>-best-practices`)
- **Frameworks**: `vue`, `angular`, `react-nextjs`, `bootstrap`, `asp-aspnet`, `dotnet-framework`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `django`, `go-http-frameworks` (`<fw>-best-practices`)
- **Testing, Security & Workflow**: `project-bootstrap`, `technical-debt-management`, `secure-coding-and-metrics`, `software-testing-techniques`, `software-maintenance-and-scm`

Add custom playbooks by placing `kebab-case.md` files with YAML frontmatter in `knowledge/` or any path configured in `xim.config.json` (`knowledgeDirs`).

## Development

```bash
npm run check          # typecheck + eslint + markdownlint + prettier
npm run lint:md        # lint all playbooks & Markdown docs via markdownlint
npm test               # test suite
npm run test:coverage  # V8 line, branch & function coverage
npm run build          # compile to dist/
```

Branch `feat/*` or `fix/*` from `dev`, commit via `xim commit`, rebase-merge into `dev` via `xim merge`, and promote `dev -> main` via pull request.

## License

[MIT](./LICENSE) © MixKP
