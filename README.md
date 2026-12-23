# xim

[![CI/CD](https://github.com/MixKP/XIM/actions/workflows/ci.yml/badge.svg)](https://github.com/MixKP/XIM/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@mixkp/xim.svg)](https://www.npmjs.com/package/@mixkp/xim)
[![Socket Badge](https://badge.socket.dev/npm/package/@mixkp/xim)](https://socket.dev/npm/package/@mixkp/xim)
[![Docker GHCR](https://img.shields.io/badge/docker-ghcr.io%2Fmixkp%2Fxim-blue)](https://github.com/MixKP/XIM/pkgs/container/xim)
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

### Docker (`ghcr.io/mixkp/xim` & Multi-Stage Build)

Run `xim` directly as an isolated container (built from a hardened 4-stage `node:22-alpine` BuildKit `Dockerfile` with `--mount=type=cache`, `tini`, and non-root `USER node`):

```bash
# Inspect any workspace with xim doctor or xim check
docker run --rm -v "${PWD}:/workspace" ghcr.io/mixkp/xim:latest doctor
docker run --rm -v "${PWD}:/workspace" ghcr.io/mixkp/xim:latest check

# Start the Stdio MCP server in Docker
docker run -i --rm -v "${PWD}:/workspace" ghcr.io/mixkp/xim:latest mcp

# Build locally with BuildKit multi-stage layer caching
DOCKER_BUILDKIT=1 docker build -t xim:local .
```

Example MCP client JSON using the container image:

```json
{
  "mcpServers": {
    "xim": {
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "-v",
        "${workspaceFolder}:/workspace",
        "ghcr.io/mixkp/xim:latest",
        "mcp"
      ]
    }
  }
}
```

## CLI (Human-Friendly & AI-Compatible)

Run `xim help` for a categorized overview, or `xim help <command>` / `xim <command> --help` for options and examples.

| Command                         | Aliases                   | Description                                                                                                                              |
| ------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `xim setup [client]`            | `init`                    | Connect `xim` to Antigravity, Claude Code, Cursor, or Windsurf (`--portable`, `--global`)                                                |
| `xim create <name> [stack]`     | `new`, `scaffold`         | Create a new project (`react`, `vue`, `nextjs`, `nestjs`, `go`, `python`, `rust`, `ts`)                                                  |
| `xim arch [open\|show\|import]` | `architecture`, `diagram` | Open local draw.io popup studio with multi-tab Architecture & UML (`Class`, `Sequence`, `Use Case`, `State`) auto-imported & live-synced |
| `xim ask "<question>"`          | `recommend`               | Get stack-aware architecture, GoF pattern, and YAGNI advice (`--full`)                                                                   |
| `xim guides [search]`           | `list`                    | Browse or filter available engineering playbooks (`--core`, `--category`, `--tag`)                                                       |
| `xim read <guide>`              | `get`                     | Read a playbook or section (`xim read typescript`, `--section`, `--raw`)                                                                 |
| `xim check`                     | `verify`                  | Scan Git diffs & untracked files for anti-slop, secrets, and layer violations                                                            |
| `xim scan [paths...]`           | `audit`                   | Scan codebase for OWASP Top 10:2025 vulnerabilities, Sonar bugs, and code smells (`--strict`)                                            |
| `xim commit "<message>"`        | `save`                    | Save a clean Conventional Commit on a feature/fix branch (`-b feat/name`)                                                                |
| `xim merge [branch]`            | `ship`                    | Rebase onto `dev` and fast-forward merge (`-d` to delete branch)                                                                         |
| `xim worktree <branch>`         | —                         | Create or reuse an isolated branch folder off `dev`                                                                                      |
| `xim doctor`                    | `status`                  | Check config, playbook frontmatter health, detected stack, and build                                                                     |
| `xim mcp`                       | —                         | Start the Stdio MCP server (Tools, Resources & Prompts)                                                                                  |
| `xim help [command]`            | `--help`, `-h`            | Show grouped command overview or detailed per-command help                                                                               |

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
xim scan --strict
xim save "add user login" -b feat/login
xim ship -d
```

Supported presets: `vite`, `nextjs`, `angular`, `nestjs`, `hono`, `turborepo`, `pnpm-monorepo`, `ts-clean`, `spring-boot`, `python-uv`, `go-mod`, `rust-cargo`.

## MCP Tools, Resources & Prompts

| Tool                      | Description                                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `xim_scaffold_project`    | Bootstrap a project or workspace using official non-interactive CLIs                                                                                 |
| `xim_design_architecture` | Generate multi-tab `docs/architecture.drawio` (System Architecture + UML `Class`/`Sequence`/`Use Case`/`State`) & optional Studio for human approval |
| `xim_read_architecture`   | Parse `docs/architecture.drawio` back into compact layers, components, edges, and boundary warnings                                                  |
| `xim_recommend_pattern`   | Match a task or code smell to architecture, GoF patterns, and detected stack guides (supports `includeExcerpts`)                                     |
| `xim_get_knowledge`       | Fetch one or more playbooks or targeted `sections` in a single batch                                                                                 |
| `xim_list_knowledge`      | Browse or filter available playbooks                                                                                                                 |
| `xim_verify_changes`      | Scan staged, unstaged, and untracked Git changes for anti-slop, secrets, and layer violations                                                        |
| `xim_scan_code`           | Run full-project OWASP Top 10:2025 security, Sonar bugs, cognitive complexity, and static code smell scan (`A-E`)                                    |
| `xim_doctor`              | Diagnose `xim` configuration, playbook health, and detected workspace stack                                                                          |
| `xim_prepare_worktree`    | Create or reuse an isolated Git worktree branched from `dev` for parallel sub-agents                                                                 |
| `xim_create_commit`       | Create a validated Conventional Commit (blocks direct commits to `main`/`dev` and secret files)                                                      |
| `xim_merge_branch`        | Rebase onto `dev` and fast-forward merge (worktree-safe)                                                                                             |

- **MCP Resources:** `xim://playbooks/core`, `xim://playbooks/owasp`, and `xim://playbooks/{slug}` (with slug autocompletion)
- **MCP Prompts:** `xim-plan-requirements`, `xim-tdd-feature`, `xim-fix-bug`, `xim-architecture-review`
- **Client Targets (`xim init`):** `antigravity`, `claude-code`, `cursor`, `windsurf`

## Playbooks

- **Core**: `requirements-and-sdlc`, `anti-slop-guardrails`, `engineering-principles`, `design-pattern-selector`, `clean-code-architecture`, `naming-conventions`, `tdd-and-testing`, `git-workflow`
- **Architecture & Principles**: `architectural-styles`, `mvc-and-presentation-patterns` (`mvc`, `mvvm`, `mvp`, `mvt`), `domain-driven-design-and-boundaries` (`ddd`, `saga`, `outbox`), `architecture-governance-c4-and-fitness` (`c4`, `fitness-functions`, `arch-guild`), `software-design-and-modeling`, `ui-design-principles`, `ux-engineering-and-usability` (`ux`, `ui-ux`), `database-sql-nosql-best-practices`, `postgresql-best-practices`, `cloud-aws-and-data-interchange`, `oop-and-functional-principles`, `component-and-system-principles`, `data-structures-and-algorithms`, `data-science-and-ai-engineering`
- **GoF Design Patterns**: `creational-patterns`, `structural-patterns`, `behavioral-patterns`
- **Languages & UI**: `typescript`, `javascript`, `html`, `css-styling`, `ui-components-and-howto-recipes` (`howto`), `java`, `kotlin`, `csharp-dotnet`, `python`, `go`, `rust`, `c-cpp`, `php`, `bash-shell` (`<lang>-best-practices`)
- **Frameworks**: `vue`, `angular`, `react-nextjs`, `bootstrap`, `asp-aspnet`, `dotnet-framework`, `nestjs`, `express-hono`, `spring-boot`, `fastapi`, `django`, `go-http-frameworks` (`<fw>-best-practices`)
- **OWASP (`xim read owasp`)**: `owasp-01-2025` .. `owasp-10-2025`, `owasp-01-2021` .. `owasp-10-2021` (`owasp-2021`), `owasp-asvs-verification-standard` (`asvs`), `owasp-cheat-sheet-series` (`cheatsheet`), `owasp-devsecops-guideline` (`devsecops`), and `owasp-wstg-testing-guide` (`wstg`)
- **Testing, Security & Workflow**: `project-bootstrap`, `technical-debt-management`, `secure-coding-and-metrics`, `cybersecurity-and-appsec`, `isc2-cybersecurity-fundamentals` (`isc2`, `bcp`, `drp`), `thai-cybersecurity-and-pdpa-compliance` (`pdpa`, `ncsa`, `thai-law`), `software-testing-techniques`, `software-maintenance-and-scm`

Add custom playbooks by placing `kebab-case.md` files with YAML frontmatter in `knowledge/` or any path configured in `xim.config.json` (`knowledgeDirs`).

## Development

```bash
npm run check              # typecheck + eslint + markdownlint + prettier
npm run lint:md            # lint all playbooks & Markdown docs via markdownlint
npm test                   # test suite
npm run test:coverage      # V8 line, branch & function coverage
npm run test:coverage:lcov # V8 coverage + coverage/lcov.info report
npm run build              # compile to dist/
```

Branch `feat/*` or `fix/*` from `dev`, commit via `xim commit`, rebase-merge into `dev` via `xim merge`, and promote `dev -> main` via pull request.

### CI/CD, Security Scanning & Auto-Tagging

Every `push` (`dev`, `main`, `v*.*.*`) and `pull_request` runs [.github/workflows/ci.yml](./.github/workflows/ci.yml):

1. **Quality, Architecture & Coverage Gate**: Runs `npm run check`, `cspell` spell checking (`npx cspell@10`), Hexagonal boundary checks, `npm run build`, `npm run test:coverage:lcov`, `xim doctor`, `xim check`, `xim scan --strict`, and `npm audit --audit-level=low`.
2. **Trivy Security Scanning (Zero-Config)**: Uses SHA-pinned `aquasecurity/trivy-action` to scan repository dependencies & secrets (`fs`), `Dockerfile` IaC misconfigurations (`config`), and the built production container image (`CRITICAL,HIGH`) before pushing.
3. **Optional SonarCloud Analysis**: Pre-configured via [sonar-project.properties](./sonar-project.properties) (`coverage/lcov.info`). Skips cleanly when `SONAR_TOKEN` is unset and activates automatically via `SonarSource/sonarqube-scan-action@v8` once `SONAR_TOKEN` is added to GitHub Repository Secrets.
4. **Conventional-Commit Auto-Tagging, GHCR & Automated npm Trusted Publisher**: On `push` to `main`, `scripts/resolve-semver-tag.ts` computes the next SemVer tag (`fix`/`perf`/`build` -> patch, `feat` -> minor, `!`/`BREAKING CHANGE:` -> major), pushes `vX.Y.Z` + a GitHub Release, publishes multi-stage BuildKit GHA-cached (`type=gha`) images to `ghcr.io/mixkp/xim` (`:dev` + `:sha-<short>` on `dev`; `:latest`, `:main`, `:X.Y.Z`, `:X.Y`, `:X`, `:sha-<short>` on `main` and `v*.*.*` tags), and runs `npm publish --provenance --access public` via GitHub OIDC Trusted Publisher (`id-token: write`, syncing `package.json` + `XIM_VERSION` via `scripts/sync-package-version.ts` with idempotent registry checks).

## License

[MIT](./LICENSE) © MixKP
