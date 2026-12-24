---
title: "AI-Era Design System Context Engine (Atlassian ADS, @atlaskit/tokens, Primitives xcss, ADS MCP & UI Styling Standard)"
category: principle
tags:
  [
    principle,
    design-system,
    context-engine,
    ads,
    atlaskit,
    ads-mcp,
    design-tokens,
    dtcg,
    primitives,
    xcss,
    ui-styling-standard,
    ui-slop,
    figma-mcp,
    accessibility,
  ]
summary: "Operationalize Atlassian Design System's AI Context Engine and atlassian-frontend-mirror architecture across machine-readable design schemas, W3C DTCG semantic tokens (@atlaskit/tokens), constrained layout primitives (Box/Stack/Inline/Grid + xcss), progressive MCP servers (@atlaskit/ads-mcp), static UI styling linters (@atlaskit/eslint-plugin-ui-styling-standard), Figma-to-Code agent pipelines, and closed-loop UI drift benchmarks."
isCore: false
patterns:
  - patternName: "Design System as a Machine-Readable AI Context Engine (Eliminating UI Slop)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "prevent ai ui slop generic inconsistent interfaces generated without brand context",
        "static human-only design system prose docs unusable by ai coding agents",
        "ai agent guessing spacing colors or inventing duplicate components instead of querying context engine",
      ]
    whenToUse: "Evolve static human-only component documentation into a machine-readable **AI Context Engine**: store component intent, `whenToUse` / `stopRule` boundaries, valid prop matrices, semantic design tokens, accessibility contracts, and voice/tone guidance as structured schemas so AI coding agents inherit exact product identity instead of defaulting to generic UI slop."
    stopRule: "Never publish unstructured marketing prose as the sole source of design guidance when structured metadata, explicit anti-patterns, and machine-queryable schemas eliminate AI guesswork."
  - patternName: "Semantic Design Token Taxonomy & W3C DTCG Metadata (@atlaskit/tokens)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "hardcoded hex colors or raw pixel values instead of semantic design tokens",
        "ai hallucinating arbitrary spacing or color tokens without w3c dtcg descriptions",
        "dark mode or high contrast theme breaking because components reference raw primitive hexes",
      ]
    whenToUse: "Author design tokens in portable W3C DTCG format (`$value`, `$type`, `$description`) using semantic dot-path names (`color.text.danger`, `color.background.neutral.subtle`, `space.200`, `radius.large`, `elevation.surface.raised`) accessed via typed `token()` helpers or CSS custom properties (`var(--ds-space-200)`), including clear usage descriptions so agents select intent-matched tokens that switch themes automatically."
    stopRule: "Never let feature components reference raw hex literals, magic pixel numbers, or palette-only names (`blue-500`) outside dedicated token/theme definition files."
  - patternName: "Constrained Layout Primitives (Box, Stack, Inline, Grid) & Type-Safe xcss (@atlaskit/primitives)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "ad-hoc nested div wrappers with custom flex margin css sprawl across feature screens",
        "arbitrary style objects bypassing design system spacing radius and surface constraints",
        "need type-safe layout primitives box stack inline grid with xcss token enforcement",
      ]
    whenToUse: "Compose screen layouts from a minimal set of token-locked layout primitives—`Box` (surface/padding container), `Stack` (vertical flex rhythm), `Inline` (horizontal alignment/wrapping), and `Grid` (2D tracks)—paired with constrained static style objects (`xcss`) whose TypeScript types only accept valid design-system token keys at compile time."
    stopRule: "Never write bespoke `.wrapper-flex-row` CSS classes or raw inline `style={{ marginTop: 13 }}` objects when `Stack`, `Inline`, `Box`, and token-constrained `xcss` express the layout safely."
  - patternName: "Progressive MCP Server Architecture for Design Systems (@atlaskit/ads-mcp Pattern)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "dumping entire design system documentation into llm prompt bloating context window",
        "ai agent needing real-time programmatic lookup for tokens icons components and a11y rules",
        "building design system mcp server with search tools skill router and zero-token cli",
      ]
    whenToUse: "Distribute design system context across three complementary agent channels—an **MCP Server** exposing narrow, progressive-disclosure tools (`search_tokens`, `search_components`, `search_icons`, `get_guidelines`, `audit_accessibility`), lightweight **`SKILL.md` routing triggers** teaching agents *when* to query the server, and fast **local CLI** commands—so agents load only the 2–3 exact artifacts needed per task."
    stopRule: "Never force coding agents to read monolithic 100k-token component catalogs upfront when progressive search tools and targeted `SKILL.md` instructions keep latency and token cost minimal."
  - patternName: "Canonical Component Metadata, Prop Contracts & Deprecation Guardrails"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "ai agent generating deprecated component props or outdated import paths",
        "missing component manifest documenting canonical package path slots and required aria props",
        "parallel bespoke ui components forked instead of reusing canonical design system primitives",
      ]
    whenToUse: "Publish machine-readable component manifests containing canonical package entry points, orthogonal variant props (`appearance`, `spacing`, `isDisabled`), compound slot contracts, mandatory accessibility props (`label`, `alt`, `aria-describedby`), and explicit migration mappings away from deprecated APIs (`no-deprecated-apis`)."
    stopRule: "Never keep deprecated props undocumented or silently accepted in AI-facing schemas—annotate every deprecation with its exact replacement API and automated codemod."
  - patternName: "Static UI Styling Standards & Compile-Time CSS Extraction (@atlaskit/ui-styling-standard)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "ban dynamic runtime styles important overrides raw hex values ui styling standard",
        "css specificity wars caused by !important overrides and external className prop leakage",
        "runtime css-in-js dynamic functions preventing static atomic css extraction",
      ]
    whenToUse: "Enforce statically analyzable, atomic-extractable styling rules modeled on `@atlaskit/eslint-plugin-ui-styling-standard`: ban dynamic runtime style functions (`no-dynamic-styles`), ban `!important` specificity overrides (`no-important-styles`, allowing only accessibility media queries like `prefers-reduced-motion`), ban unsafe raw literals outside `token()` (`no-unsafe-values`, `use-tokens-space`), and prevent arbitrary `className` style injection across component boundaries."
    stopRule: "Never reach for `!important` or runtime style interpolation to patch specificity collisions—fix cascade order with semantic tokens, constrained `xcss`, or CSS cascade layers."
  - patternName: "Agentic Design-to-Code Pipeline (Figma MCP + Design System MCP + Coding Agent)"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "translating figma mockups to frontend code manually producing mismatched tokens and components",
        "connecting figma desktop mcp with design system mcp and coding agent workflow",
        "ai recreating raw divs from figma frames instead of mapping to canonical design system components",
      ]
    whenToUse: "Chain a structured 4-stage agentic pipeline: (1) inspect frame hierarchy, auto-layout gaps, and bound variables from **Figma MCP**, (2) resolve exact semantic tokens, icons, and canonical components from **Design System MCP**, (3) implement accessible code across all 8 interactive states using layout primitives, and (4) run automated styling and WCAG A11y linters before opening a PR."
    stopRule: "Never convert raw Figma pixel coordinates directly into absolute-positioned `<div>` soup—always map Figma auto-layout and variable names to semantic tokens and canonical components."
  - patternName: "Closed-Loop Automated Enforcement, Codemods & AI UI Drift Benchmarks"
    classification: AI Design System & Context Engine Principle
    problemSignals:
      [
        "ai-generated frontend pull requests silently introducing hardcoded colors and a11y regressions",
        "manual design reviews failing to catch token bypasses missing alt text or removed focus outlines",
        "measuring design system token adoption component reuse and wcag compliance across ai code",
      ]
    whenToUse: "Close the feedback loop by encoding design-system and WCAG 2.2 AA checks (`ensure-design-token-usage`, `use-tokens-space`, `no-important-styles`, missing `<img alt>`, clickable `<div>` without `<button>`, removed focus outlines) directly into ESLint, `xim scan`, and CI quality gates, pairing migrations with deterministic AST codemods and tracking token adoption and component reuse benchmarks."
    stopRule: "Never rely solely on human visual review to catch token or accessibility drift—enforce deterministic static checks in local pre-commit and CI gates."
---

# AI-Era Design System Context Engine

Modern design systems—exemplified by the **Atlassian Design System (ADS)** and its open-source frontend mirror (`atlassian-frontend-mirror`)—are no longer just human-readable Figma kits and React libraries. In the AI era, a design system must act as a **machine-readable Context Engine** that feeds exact tokens, layout primitives, component contracts, and automated lint guardrails directly to coding agents.

## 1. Why Static Docs Produce "UI Slop"

Without structured constraints, generative AI averages across the open web—emitting raw `#hex` colors, `13px` magic spacing, `<div onClick>` anti-patterns, and `!important` CSS patches. A Context Engine fixes this by organizing design knowledge into four machine-readable layers:

1. **Foundational Tokens (`@atlaskit/tokens` / W3C DTCG)**: Semantic names (`color.text.danger`, `space.200`) with `$value`, `$type`, and usage `$description`.
2. **Constrained Layout Primitives (`@atlaskit/primitives` + `xcss`)**: Token-locked `Box`, `Stack`, `Inline`, and `Grid` components that make invalid spacing a compile-time error.
3. **Progressive Agent Delivery (`@atlaskit/ads-mcp` + `SKILL.md` + CLI)**: Targeted search tools (`search_tokens`, `search_components`, `search_icons`, `audit_accessibility`) that prevent context-window bloat.
4. **Closed-Loop Static Enforcement (`@atlaskit/eslint-plugin-design-system` & `eslint-plugin-ui-styling-standard`)**: Deterministic lint rules and AST codemods that block violations before merge.

## 2. Token-Locked Primitives & `xcss` Pattern

```tsx
import { Box, Inline, Stack, xcss } from "@atlaskit/primitives";
import { token } from "@atlaskit/tokens";

const panelStyles = xcss({
  backgroundColor: "color.background.neutral.subtle",
  borderColor: "color.border",
  borderRadius: "border.radius.200",
  borderStyle: "solid",
  borderWidth: "border.width",
  padding: "space.200",
});

export const BillingSummaryCard = (): JSX.Element => (
  <Box xcss={panelStyles}>
    <Stack space="space.150">
      <Inline space="space.100" spread="space-between" alignBlock="center">
        <span>Monthly Total</span>
        <strong style={{ color: token("color.text.brand") }}>$49.00</strong>
      </Inline>
    </Stack>
  </Box>
);
```

## 3. Automated UI Styling & Accessibility Guardrails

Pair MCP context delivery with static lint checks (ESLint plugins + `xim scan --strict`):

```js
export const uiGuardrailRules = {
  "@atlaskit/design-system/ensure-design-token-usage": "error",
  "@atlaskit/design-system/no-deprecated-apis": "error",
  "@atlaskit/ui-styling-standard/use-tokens-space": "error",
  "@atlaskit/ui-styling-standard/no-unsafe-values": "error",
  "@atlaskit/ui-styling-standard/no-dynamic-styles": "error",
  "@atlaskit/ui-styling-standard/no-important-styles": "error",
};
```

## 4. Agentic Design-to-Code Loop

1. **Extract Intent**: Read layout hierarchy, auto-layout spacing, and Figma variables via Figma MCP (or design spec).
2. **Resolve Context**: Query Design System MCP (`xim://playbooks/ui-ux`, token/component search tools) for canonical tokens and primitives.
3. **Implement Complete States**: Build all 8 interactive states (`Default`, `Hover`, `Focus-Visible`, `Active`, `Loading`, `Disabled`, `Empty`, `Error`) using semantic `<button>` / ARIA roles and `>= 44x44px` hit areas.
4. **Verify Automatically**: Run `xim scan --strict` and UI styling/accessibility linters so zero hardcoded hexes, `!important` overrides, missing `alt` attributes, or removed focus outlines slip into production.
