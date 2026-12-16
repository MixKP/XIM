import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerXimPrompts(server: McpServer): void {
  server.registerPrompt(
    "xim-tdd-feature",
    {
      title: "Implement Feature via xim TDD Workflow",
      description:
        "Guide design, Red-Green-Refactor TDD, anti-slop checks, and linear dev rebase-merge for a new feature.",
      argsSchema: {
        task: z.string().min(1).describe("Feature or change to design and implement."),
        cwd: z.string().min(1).optional().describe("Target project root path."),
      },
    },
    (args) => {
      const cwdInstruction = args.cwd !== undefined ? ` with cwd="${args.cwd}"` : "";
      const promptText = [
        `Implement the following feature using the xim software engineering workflow: ${args.task}`,
        "",
        `1. Call \`xim_recommend_pattern\` with \`taskOrSmell\`${cwdInstruction} to resolve stack idioms, architecture, and YAGNI stop-rules.`,
        "2. Fetch recommended playbooks in one batch via `xim_get_knowledge` (or read `xim://playbooks/{slug}` resources).",
        "3. Follow strict Red-Green-Refactor TDD: write a failing behavioral test first, implement minimal clean code, then refactor.",
        "4. Run project quality gates (typecheck, lint, format, build, tests).",
        "5. Commit on a `feat/<kebab-name>` branch off `dev` via `xim_create_commit`, then merge into `dev` via `xim_merge_branch` (never merge into `main`).",
      ].join("\n");

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: promptText,
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "xim-fix-bug",
    {
      title: "Reproduce & Fix Bug via xim Workflow",
      description:
        "Reproduce a bug in a failing regression test first, apply a minimal fix, and ship cleanly to dev.",
      argsSchema: {
        bugDescription: z.string().min(1).describe("Observed bug or regression to fix."),
        cwd: z.string().min(1).optional().describe("Target project root path."),
      },
    },
    (args) => {
      const cwdInstruction = args.cwd !== undefined ? ` with cwd="${args.cwd}"` : "";
      const promptText = [
        `Fix the following bug using the xim engineering workflow: ${args.bugDescription}`,
        "",
        `1. Call \`xim_recommend_pattern\`${cwdInstruction} to load stack conventions and anti-slop guardrails.`,
        "2. Reproduce the bug in a failing regression test BEFORE modifying production code.",
        "3. Apply the minimal clean root-cause fix without adding workarounds or lint suppressions.",
        "4. Run all quality gates and commit on a `fix/<kebab-name>` branch via `xim_create_commit`, then rebase-merge into `dev` via `xim_merge_branch`.",
      ].join("\n");

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: promptText,
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "xim-architecture-review",
    {
      title: "Audit Architecture & Anti-Slop Quality",
      description:
        "Review a module, diff, or code smell against Clean Architecture, SOLID, YAGNI, and stack idioms.",
      argsSchema: {
        scopeOrSmell: z.string().min(1).describe("Module, diff, or code smell to audit."),
        cwd: z.string().min(1).optional().describe("Target project root path."),
      },
    },
    (args) => {
      const cwdInstruction = args.cwd !== undefined ? ` with cwd="${args.cwd}"` : "";
      const promptText = [
        `Perform a software engineering architecture and anti-slop audit for: ${args.scopeOrSmell}`,
        "",
        `1. Call \`xim_recommend_pattern\`${cwdInstruction} to identify applicable architecture, GoF patterns, and YAGNI stop-rules.`,
        "2. Check layer boundaries, naming conventions, type safety, testability, and unnecessary abstractions.",
        "3. Report concrete, prioritized findings with exact file paths and minimal refactoring steps.",
      ].join("\n");

      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: promptText,
            },
          },
        ],
      };
    },
  );
}
