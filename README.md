# xim

[![CI](https://github.com/MixKP/XIM/actions/workflows/ci.yml/badge.svg)](https://github.com/MixKP/XIM/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](https://nodejs.org)

MCP tools and skill for developing software like a software engineer.

Instead of letting AI generate ad-hoc code, `xim` guides agents through a real software engineering workflow: bootstrap projects with official CLIs, design around Clean Architecture and GoF patterns, follow stack conventions, write tests first (TDD), and ship through linear `dev -> main` Git branches.

## Install

```bash
git clone https://github.com/MixKP/XIM.git
cd XIM
npm install
npm run build
npm link
```

Configure MCP and `SKILL.md` for your client:

```bash
xim init --target antigravity
xim init --target claude-code,cursor --scope global
xim doctor
```

## CLI

| Command                | Description                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `xim init`             | Install MCP config, `SKILL.md`, and always-on rules (`--scope project\|global`, `--target`, `--mode npx\|global-bin`, `--dry-run`) |
| `xim mcp`              | Start the Stdio MCP server (Tools, Resources & Prompts)                                                                            |
| `xim scaffold`         | Bootstrap single-repo, monorepo, or multi-repo projects via official CLIs                                                          |
| `xim recommend <task>` | Recommend stack-filtered architecture, GoF patterns, and idioms (`--cwd`, `--lang`, `--framework`, `--excerpts`)                   |
| `xim verify`           | Scan Git diffs and untracked files for anti-slop, secret, conflict-marker, and layer violations (`--staged`, `--cwd`)              |
| `xim list [query]`     | List or filter playbooks (`--core`, `--category`, `--tag`)                                                                         |
| `xim get <slug>`       | Print a playbook or specific sections (`--section <heading>`)                                                                      |
| `xim commit`           | Stage and create a Conventional Commit on a feature/fix branch                                                                     |
| `xim merge`            | Rebase a branch onto `dev` and fast-forward merge                                                                                  |
| `xim doctor`           | Check config, playbook frontmatter, detected project stack, and build                                                              |

### Scaffolding Examples

```bash
xim scaffold --name web-app --preset vite --template react-ts
xim scaffold --name workspace --topology monorepo --preset pnpm-monorepo \
  --member apps/web:vite:vue-ts --member apps/api:nestjs
xim scaffold --name platform --topology multi-repo \
  --member web:vite:react-ts --member api:spring-boot
```

Supported presets: `vite`, `nextjs`, `angular`, `nestjs`, `hono`, `turborepo`, `pnpm-monorepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`.

## MCP Tools, Resources & Prompts

| Tool                    | Description                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `xim_scaffold_project`  | Bootstrap a project or workspace using official non-interactive CLIs                                             |
| `xim_recommend_pattern` | Match a task or code smell to architecture, GoF patterns, and detected stack guides (supports `includeExcerpts`) |
| `xim_get_knowledge`     | Fetch one or more playbooks or targeted `sections` in a single batch                                             |
| `xim_list_knowledge`    | Browse or filter available playbooks                                                                             |
| `xim_verify_changes`    | Scan staged, unstaged, and untracked Git changes for anti-slop, secrets, and layer violations                    |
| `xim_doctor`            | Diagnose `xim` configuration, playbook health, and detected workspace stack                                      |
| `xim_prepare_worktree`  | Create or reuse an isolated Git worktree branched from `dev` for parallel sub-agents                             |
| `xim_create_commit`     | Create a validated Conventional Commit (blocks direct commits to `main`/`dev` and secret files)                  |
| `xim_merge_branch`      | Rebase onto `dev` and fast-forward merge (worktree-safe)                                                         |

- **MCP Resources:** `xim://playbooks/core` and `xim://playbooks/{slug}` (with slug autocompletion)
- **MCP Prompts:** `xim-tdd-feature`, `xim-fix-bug`, `xim-architecture-review`
- **Client Targets (`xim init`):** `antigravity`, `claude-code`, `cursor`, `windsurf`

## Playbooks

- **Core**: `anti-slop-guardrails`, `engineering-principles`, `design-pattern-selector`, `clean-code-architecture`, `naming-conventions`, `tdd-and-testing`, `git-workflow`
- **Architecture & Principles**: `architectural-styles`, `oop-and-functional-principles`, `component-and-system-principles`
- **GoF Design Patterns**: `creational-patterns`, `structural-patterns`, `behavioral-patterns`
- **Languages**: `typescript`, `java`, `python`, `go`, `rust` (`<lang>-best-practices`)
- **Frameworks**: `vue`, `angular`, `react-nextjs`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `go-http-frameworks` (`<fw>-best-practices`)
- **Workflow**: `project-bootstrap`, `technical-debt-management`

Add custom playbooks by placing `kebab-case.md` files with YAML frontmatter in `knowledge/` or any path configured in `xim.config.json` (`knowledgeDirs`).

## Development

```bash
npm run check   # typecheck + eslint + prettier
npm test        # test suite
npm run build   # compile to dist/
```

Branch `feat/*` or `fix/*` from `dev`, commit via `xim commit`, rebase-merge into `dev` via `xim merge`, and promote `dev -> main` via pull request.

## License

[MIT](./LICENSE) © MixKP
