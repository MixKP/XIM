# xim

Configurable anti-slop software engineering skills, MCP server, and CLI built with Clean Code & Design Patterns in TypeScript.

## Quick Start

```bash
npm install
npm run build
npm run check
npm test
```

## CLI Commands

```bash
# Inspect setup health, config, and playbooks
node dist/bin.js doctor

# List or search knowledge playbooks
node dist/bin.js list
node dist/bin.js list pattern

# Read a playbook directly from terminal
node dist/bin.js get design-pattern-selector

# Preview setup for configured AI clients (dry run)
node dist/bin.js init --dry-run --target antigravity,claude-code,cursor

# Install MCP config + front-door SKILL.md into current project (or --scope global)
node dist/bin.js init --scope project --target antigravity

# Generate a local xim.config.json in any project
node dist/bin.js init --init-config

# Create a Conventional Commit in one token-minimal call (blocks direct commits to main/dev)
node dist/bin.js commit --type feat --scope git --branch feat/my-feature --subject "add feature"

# Run the Stdio MCP server
node dist/bin.js mcp
```

To use `xim` globally on your machine during local development:

```bash
npm link
xim doctor
```

## Configuration (`xim.config.json`)

Edit `xim.config.json` (with IDE autocomplete via `xim.config.schema.json`) to customize:

- **`knowledgeDirs`**: Add personal or project-specific Markdown folders. Later directories override earlier slugs.
- **`defaultTargets` & `defaultScope`**: Control what `xim init` configures by default.
- **`targets`**: Enable/disable or customize paths for `antigravity`, `claude-code`, `cursor`, or add any new AI client without changing TypeScript code.
- **`mcpCommand`**: Switch between `"local-node"`, `"global-bin"`, `"npx"`, or `"custom"`.
- **`gitWorkflow`**: Configure `mainBranch`, `devBranch`, allowed `branchPrefixes`, protected-branch guardrails, and Commitizen validation.

## Adding New Knowledge

Drop a new `kebab-case.md` file into `knowledge/` (or any directory listed in `knowledgeDirs`) with YAML frontmatter. Both `xim list`/`xim get` and the MCP tools discover it automatically—zero code changes required.
