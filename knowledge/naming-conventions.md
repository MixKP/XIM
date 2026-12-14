---
title: Naming Conventions
category: naming
tags: [naming, clean-code, typescript, eslint, mcp]
summary: Consistent naming rules across MCP tools, skills, filenames, interfaces, functions, and booleans.
isCore: true
---

# Naming Conventions

Consistent naming reduces cognitive load for both humans and AI agents.

## 1. AI & MCP Surface

- **MCP Server:** lowercase short namespace (`xim`).
- **MCP Tools:** `snake_case` with namespace prefix and `verb_noun` (`xim_list_knowledge`, `xim_get_knowledge`, `xim_recommend_pattern`).
- **Skills:** `kebab-case` directory and frontmatter `name` (`skills/xim/SKILL.md`).
- **Knowledge Files / Slugs:** `kebab-case.md` (`naming-conventions.md` -> slug `naming-conventions`).

## 2. Files & Folders

- Always use `kebab-case` across all source files to prevent macOS/Linux Git casing bugs.
- Attach a clear role suffix when a file implements a structural role:
  - `.repository.ts`, `.loader.ts`, `.strategy.ts`, `.registry.ts`, `.tool.ts`, `.server.ts`, `.command.ts`, `.test.ts`.

## 3. TypeScript Identifiers

- **Interfaces:** `PascalCase` named by domain role **without** an `I` prefix (`KnowledgeRepository`, never `IKnowledgeRepository`).
- **Implementations:** Name by concrete technology (`MarkdownKnowledgeRepository`, `JsonConfigLoader`).
- **Functions & Methods:** `camelCase` using `verb + noun` (`findBySlug`, `recommendPatterns`, `parseKnowledgeMarkdown`). Avoid vague verbs (`process`, `handle`, `doWork`, `getData`).
- **Booleans:** Prefix with `is`, `has`, `can`, `should`, `did`, or `will` (`isCore`, `isDryRun`, `hasFrontmatter`).
- **Constants:** `UPPER_SNAKE_CASE` for module-level constants (`VALID_CATEGORIES`).
- **Banned Noise Words:** Avoid generic names like `data`, `info`, `item`, `temp`, `helper`, `manager`, `utils`.
