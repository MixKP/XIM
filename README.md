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

| Command            | Description                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `xim init`         | Install MCP config and `SKILL.md` (`--scope project\|global`, `--target`, `--dry-run`, `--init-config`) |
| `xim mcp`          | Start the Stdio MCP server                                                                              |
| `xim scaffold`     | Bootstrap single-repo, monorepo, or multi-repo projects via official CLIs                               |
| `xim list [query]` | List or filter playbooks (`--core`, `--category`, `--tag`)                                              |
| `xim get <slug>`   | Print a playbook                                                                                        |
| `xim commit`       | Stage and create a Conventional Commit on a feature/fix branch                                          |
| `xim merge`        | Rebase a branch onto `dev` and fast-forward merge                                                       |
| `xim doctor`       | Check config, playbook frontmatter, detected project stack, and build                                   |

### Scaffolding Examples

```bash
xim scaffold --name web-app --preset vite --template react-ts
xim scaffold --name workspace --topology monorepo --preset pnpm-monorepo \
  --member apps/web:vite:vue-ts --member apps/api:nestjs
xim scaffold --name platform --topology multi-repo \
  --member web:vite:react-ts --member api:spring-boot
```

Supported presets: `vite`, `nextjs`, `angular`, `nestjs`, `hono`, `turborepo`, `pnpm-monorepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`.

## MCP Tools

| Tool                    | Description                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `xim_scaffold_project`  | Bootstrap a project or workspace using official non-interactive CLIs                            |
| `xim_recommend_pattern` | Match a task or code smell to architecture, GoF patterns, principles, and detected stack guides |
| `xim_get_knowledge`     | Fetch one or more playbooks by slug                                                             |
| `xim_list_knowledge`    | Browse or filter available playbooks                                                            |
| `xim_create_commit`     | Create a validated Conventional Commit (blocks direct commits to `main` and `dev`)              |
| `xim_merge_branch`      | Rebase onto `dev` and fast-forward merge (worktree-safe)                                        |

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
