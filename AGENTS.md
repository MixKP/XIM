# xim Workspace Rules (`AGENTS.md`)

All AI coding agents working inside this repository must strictly follow these engineering rules.

## 1. Hexagonal Clean Architecture & Layer Boundaries

Respect unidirectional dependency boundaries at all times:

- **`src/domain/`**: Pure domain types, Discriminated Unions, value objects, validation helpers, and port interfaces organized into `{model,repository,interface,class}/` (with `class/` partitioned into 6 acyclic sub-domains: `{architecture,foundation,git,knowledge,scan,workspace}/`). **Zero `node:*`, filesystem, `child_process`, or MCP SDK imports.**
- **`src/adapters/`**: Concrete infrastructure implementations (`{model,repository,interface,class}/`, with `class/` mirroring the 6 sub-domains `{architecture,foundation,git,knowledge,scan,workspace}/`: filesystem, Git CLI, JSON config loader, project stack detector, client installers, project scaffolders).
- **`src/mcp/`**: Stdio MCP server and `McpTool` handlers (`{model,interface,class}/`) delegating exclusively to domain ports.
- **`src/cli/`**: CLI router, `CliCommand` handlers, and OOP `BaseCliOptions` subclasses (`{model,interface,class}/`) depending **only** on `src/domain/` ports. **Zero `adapters/` imports** (enforced in CI via `! grep -rn "adapters/" src/cli/`).
- **`src/main.ts`**: Sole Composition Root wiring concrete adapters into CLI and MCP commands.

## 2. Think-Before-Write & Strict TDD (`Red -> Green -> Refactor`)

1. **Pre-Flight Check**: Before creating or editing any `.ts` file, verify exact target layer, exact relative `.js` ESM import depth, explicit parameter and return types on module boundaries, and upfront precondition validation. Never write broken trial-and-error imports to disk (prevents stale `errorType` caching in IDE ESLint `projectService` daemons).
2. **Test-First (TDD)**: Write a failing behavioral test in `tests/*.test.ts` first (**RED**), run `npm test` to confirm it fails for the expected reason, implement the minimal clean production code to pass (**GREEN**), then refactor duplication and structure while green (**REFACTOR**).
3. **Bug Fixes**: On every `fix/*` branch, reproduce the bug in a failing regression test before modifying production code.
4. **Test Design**: Assert observable behavior using lightweight in-memory Fakes or isolated temp directories rather than fragile internal mocks. Keep test code strictly typed with zero test debt.

## 3. Code Style & Zero Technical Debt

- **Self-Documenting Code**: Zero narrative comments (`//` or `/* */`) in `.ts` files (`#!/usr/bin/env node` on line 1 of `src/main.ts` is the sole runtime directive). Express intent through descriptive names and small single-purpose functions (SRP + SLAP).
- **Strict Type Safety**: Zero `any` (including uninitialized untyped `let` variables), zero `as Type` assertions (`as const` only), explicit module boundary types (`@typescript-eslint/explicit-module-boundary-types: "error"`), Discriminated Unions for domain outcomes, and upfront boundary validation.
- **Naming & Structure Conventions**: Pure dot-free `kebab-case.ts` filenames, private (non-exported) stateless `class <Name>Service` with a single `export const <name>Service = new <Name>Service();`, no `I`-prefixed interfaces, boolean identifiers prefixed with `is`/`has`/`can`/`should`/`did`/`will`, zero junk-drawer modules (`utils.ts`, `helpers.ts`, `common.ts`), and bounded complexity (`McCabe CC <= 20`, `nesting <= 4`, `params <= 5`, `file <= 650 lines`).
- **Zero Broken Windows**: Never add `eslint-disable`, `<!-- markdownlint-disable -->`, `@ts-ignore`, `@ts-expect-error`, or skipped broken tests to bypass quality checks.

## 4. Knowledge Base Standards (`knowledge/**/*.md`)

- Every playbook must use `kebab-case.md` with valid YAML frontmatter (`title`, `summary`, `category`, `tags`, `isCore`) and pass both `npm run lint:md` (`markdownlint`) and `node dist/main.js doctor` with `0 issues`.
- Whenever playbooks or classified rules are added or modified, update corresponding repository/tool tests so counts and health checks stay exact.

## 5. Mandatory Verification & Git Rebase-Merge Workflow

- **Protected Branches**: Never commit directly to `main` or `dev`, and **never merge into `main`** (`dev -> main` is strictly human-reviewed via GitHub Pull Request **Rebase and merge**).
- **Branching**: Always branch `<prefix>/<kebab-name>` (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `build`, `ci` — lowercase letters, digits, and hyphens only, no dots) from `dev`.
- **Parallel Sub-Agents**: Isolate each concurrent writer in its own working tree off `dev` (`git worktree` / shared workspace) so writers never collide.
- **Pre-Commit Quality Gate** (must exit `0` before every commit):

  ```bash
  npm run format && npm run check && (! grep -rn "adapters/" src/cli/) && npm run build && npm test && node dist/main.js doctor && node dist/main.js check && node dist/main.js scan --strict
  ```

- **Zero-Token Commit & Merge**:
  - Commit in one call via `node dist/main.js commit` (or `xim_create_commit`).
  - Immediately rebase and fast-forward merge into `dev` via `node dist/main.js merge --branch <branch> --delete-branch` (or `xim_merge_branch`).
