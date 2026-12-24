import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const PLAN_REQUIREMENTS_ARGS_SCHEMA = {
  request: z.string().min(1).describe("Raw feature, system, or product request to analyze."),
  cwd: z.string().min(1).optional().describe("Target project root path."),
};

const TDD_FEATURE_ARGS_SCHEMA = {
  task: z.string().min(1).describe("Feature or change to design and implement."),
  cwd: z.string().min(1).optional().describe("Target project root path."),
};

const FIX_BUG_ARGS_SCHEMA = {
  bugDescription: z.string().min(1).describe("Observed bug or regression to fix."),
  cwd: z.string().min(1).optional().describe("Target project root path."),
};

const ARCHITECTURE_REVIEW_ARGS_SCHEMA = {
  scopeOrSmell: z.string().min(1).describe("Module, diff, or code smell to audit."),
  cwd: z.string().min(1).optional().describe("Target project root path."),
};

const DESIGN_UI_ARGS_SCHEMA = {
  featureOrScreen: z.string().min(1).describe("UI screen, component, or user flow to design."),
  cwd: z.string().min(1).optional().describe("Target project root path."),
};

const createUserTextMessage = (
  text: string,
): {
  messages: [{ role: "user"; content: { type: "text"; text: string } }];
} => {
  return {
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text,
        },
      },
    ],
  };
};

const buildCwdSuffix = (cwd?: string): string => {
  return cwd !== undefined ? ` with cwd="${cwd}"` : "";
};

const buildPlanRequirementsPrompt = (request: string, cwd?: string): string => {
  const cwdInstruction = buildCwdSuffix(cwd);
  return [
    `Perform Software Requirements Engineering and SDLC planning before coding for: ${request}`,
    "",
    `1. Read \`requirements-and-sdlc\` via \`xim_get_knowledge\` (or \`xim://playbooks/requirements-and-sdlc\`) and call \`xim_recommend_pattern\`${cwdInstruction}.`,
    "2. Run a concise TELOS Feasibility check (Technical, Economic, Legal/Compliance, Operational, Schedule) and flag any ambiguous or contradictory requirements instead of silently guessing business rules.",
    "3. Separate Functional Requirements (FRs) from Non-Functional Requirements (NFRs: Security, Reliability/Idempotency, Performance/Resource Bounds, Observability, Maintainability).",
    "4. Write objective Given-When-Then Acceptance Criteria paired via V-Model to automated Unit, Integration, and Acceptance tests, plus an explicit Won't-Do scope boundary (YAGNI).",
    "5. For multi-component or risky designs, visualize the proposed multi-layer system via `xim_design_architecture` (`xim arch`), capture non-obvious trade-offs in a concise ADR, and break implementation into vertical Iterative TDD slices onto `dev`.",
  ].join("\n");
};

const buildTddFeaturePrompt = (task: string, cwd?: string): string => {
  const cwdInstruction = buildCwdSuffix(cwd);
  return [
    `Implement the following feature using the xim software engineering workflow: ${task}`,
    "",
    `1. Confirm unambiguous Functional + Non-Functional Requirements and Given-When-Then Acceptance Criteria (\`requirements-and-sdlc\`), then call \`xim_recommend_pattern\` with \`taskOrSmell\`${cwdInstruction} to resolve stack idioms, architecture, and YAGNI stop-rules.`,
    "2. Fetch recommended playbooks in one batch via `xim_get_knowledge` (or read `xim://playbooks/{slug}` resources).",
    "3. For new systems or multi-layer architectural changes, generate a visual System Design diagram with `xim_design_architecture` (tagging nodes with `tech` SVG logos like `docker`, `go`, `rust`, `python`, `java`, `postgresql`, `redis`, `kafka`), pair with a Mermaid `sequenceDiagram` or `stateDiagram-v2` when async/stateful flows are complex (`software-design-and-modeling`), wait for human review/edits via `xim arch`, and read back via `xim_read_architecture` before coding.",
    "4. Follow strict Red-Green-Refactor TDD (`tdd-and-testing`, `software-testing-techniques`): write failing behavioral tests covering Equivalence Partitions, Robust BVA (`min-1, min, max, max+1`), Decision Tables / State Transitions, and error-path branches first—never a single happy-path test—then implement minimal clean code and refactor.",
    "5. Run `xim_verify_changes` and project quality gates (typecheck, lint, format, build, tests).",
    "6. Commit on a `feat/<kebab-name>` branch off `dev` via `xim_create_commit`, then merge into `dev` via `xim_merge_branch` (never merge into `main`).",
  ].join("\n");
};

const buildFixBugPrompt = (bugDescription: string, cwd?: string): string => {
  const cwdInstruction = buildCwdSuffix(cwd);
  return [
    `Fix the following bug using the xim engineering workflow: ${bugDescription}`,
    "",
    `1. Call \`xim_recommend_pattern\`${cwdInstruction} to load stack conventions and anti-slop guardrails. On unfamiliar or undocumented codebases, reverse-engineer the architecture first via \`xim_read_architecture({ shouldAutoImportIfMissing: true })\` (\`software-maintenance-and-scm\`).`,
    "2. Reproduce the bug in a failing regression test BEFORE modifying production code (Corrective Maintenance on a `fix/<kebab-name>` branch).",
    "3. Apply the minimal clean root-cause fix without mixing unrelated Preventive refactors or adding lint suppressions.",
    "4. Run `xim_verify_changes` and all quality gates, commit via `xim_create_commit` (noting SemVer `PATCH` vs `MAJOR` breaking impact), then rebase-merge into `dev` via `xim_merge_branch`.",
  ].join("\n");
};

const buildArchitectureReviewPrompt = (scopeOrSmell: string, cwd?: string): string => {
  const cwdInstruction = buildCwdSuffix(cwd);
  return [
    `Perform a software engineering architecture and anti-slop audit for: ${scopeOrSmell}`,
    "",
    `1. Call \`xim_recommend_pattern\`${cwdInstruction} to identify applicable architecture, GoF patterns, and YAGNI stop-rules.`,
    "2. Call `xim_read_architecture` (or `xim_design_architecture` if no diagram exists yet) to inspect layers, tech stack boundaries, Clean Architecture inversions, DFD trust-boundary/data-store violations, ADP cycles, and High Fan-Out (`>= 6`) warnings.",
    "3. Check layer boundaries, 6-level Coupling / 7-level Cohesion smells (`engineering-principles`, `software-design-and-modeling`), Phase 3 complexity ceilings (`McCabe CC <= 20`, `nesting <= 4`, `params <= 5`, `file <= 650`), OWASP security boundaries (`secure-coding-and-metrics`), naming conventions, type safety, testability, and unnecessary abstractions.",
    "4. Report concrete, prioritized findings with exact file paths and minimal refactoring steps.",
  ].join("\n");
};

const buildDesignUiPrompt = (featureOrScreen: string, cwd?: string): string => {
  const cwdInstruction = buildCwdSuffix(cwd);
  return [
    `Design and implement an anti-slop UI for: ${featureOrScreen}`,
    "",
    `1. Load \`xim://playbooks/ui-ux\` (or call \`xim_get_knowledge({ slug: "ui-ux" })\`) and call \`xim_recommend_pattern\`${cwdInstruction} to resolve stack framework and design-system idioms.`,
    "2. Map layout and visual hierarchy to 3-tier semantic design tokens (`color.*`, `space.*`, `radius.*`) and constrained layout primitives (`Box`, `Stack`, `Inline`, `Grid` / semantic CSS variables) — zero hardcoded hex colors or `!important` overrides.",
    "3. Implement the complete 8-state interactive matrix (`Default`, `Hover`, `Focus-Visible`, `Active`, `Loading`, `Disabled`, `Empty`, `Error`) with Doherty `< 400ms` perceived performance, Fitts `>= 44x44px` hit targets, Hick single primary CTA, and WCAG 2.2 AA contrast & keyboard navigation.",
    "4. Follow Red-Green-Refactor TDD with behavioral and accessibility tests (semantic `<button>`, `alt` attributes, `:focus-visible`).",
    "5. Run `xim_scan_code` (`xim scan --strict`) and `xim_verify_changes` before committing via `xim_create_commit`.",
  ].join("\n");
};

const registerXimPrompts = (server: McpServer): void => {
  server.registerPrompt(
    "xim-plan-requirements",
    {
      title: "Analyze Requirements, NFRs, Acceptance Criteria & SDLC Slices",
      description:
        "Validate requirements against IEEE SRS criteria, TELOS feasibility, Non-Functional quality attributes, Given-When-Then Acceptance Criteria, and V-Model test mapping before coding.",
      argsSchema: PLAN_REQUIREMENTS_ARGS_SCHEMA,
    },
    (args) => createUserTextMessage(buildPlanRequirementsPrompt(args.request, args.cwd)),
  );

  server.registerPrompt(
    "xim-tdd-feature",
    {
      title: "Implement Feature via xim TDD Workflow",
      description:
        "Guide design, Red-Green-Refactor TDD, anti-slop checks, and linear dev rebase-merge for a new feature.",
      argsSchema: TDD_FEATURE_ARGS_SCHEMA,
    },
    (args) => createUserTextMessage(buildTddFeaturePrompt(args.task, args.cwd)),
  );

  server.registerPrompt(
    "xim-fix-bug",
    {
      title: "Reproduce & Fix Bug via xim Workflow",
      description:
        "Reproduce a bug in a failing regression test first, apply a minimal fix, and ship cleanly to dev.",
      argsSchema: FIX_BUG_ARGS_SCHEMA,
    },
    (args) => createUserTextMessage(buildFixBugPrompt(args.bugDescription, args.cwd)),
  );

  server.registerPrompt(
    "xim-architecture-review",
    {
      title: "Audit Architecture & Anti-Slop Quality",
      description:
        "Review a module, diff, or code smell against Clean Architecture, SOLID, YAGNI, and stack idioms.",
      argsSchema: ARCHITECTURE_REVIEW_ARGS_SCHEMA,
    },
    (args) => createUserTextMessage(buildArchitectureReviewPrompt(args.scopeOrSmell, args.cwd)),
  );

  server.registerPrompt(
    "xim-design-ui",
    {
      title: "Design & Build Anti-Slop UI via Design System Context Engine",
      description:
        "Guide token-first, primitive-constrained, 8-state WCAG 2.2 AA UI design and verification using xim UI/UX and ADS Context Engine playbooks.",
      argsSchema: DESIGN_UI_ARGS_SCHEMA,
    },
    (args) => createUserTextMessage(buildDesignUiPrompt(args.featureOrScreen, args.cwd)),
  );
};

class XimMcpPromptsService {
  public registerXimPrompts(server: McpServer): void {
    registerXimPrompts(server);
  }
}

export const ximMcpPromptsService = new XimMcpPromptsService();
