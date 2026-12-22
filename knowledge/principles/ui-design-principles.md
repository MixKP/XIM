---
title: "UI Design Principles & Systematic Design Systems (Figma Resource Library, Apple HIG, Gestalt, Fitts/Hick & Anti-UI-Slop)"
category: principle
tags:
  [
    principle,
    ui-design,
    ux,
    design-system,
    figma,
    hig,
    apple-hig,
    visual-hierarchy,
    typography,
    spacing,
    gestalt,
    design-tokens,
    user-agency,
    privacy-ux,
    rtl,
    direct-manipulation,
    accessibility,
    wcag,
  ]
summary: Operationalize Figma's UI Design Principles and Apple Human Interface Guidelines (HIG) across visual hierarchy, 4px/8px Gestalt spacing, 3-tier design tokens & WCAG 2.2 contrast, Hick's/Fitts's laws, 8-state matrices, variant composition, content-first deference/depth, user agency/undo, responsible zero-dark-pattern UX, and Dynamic Type/RTL flexibility.
isCore: false
patterns:
  - patternName: Visual Hierarchy, Modular Type Ramp & Single Focal Point
    classification: UI & Design System Principle
    problemSignals:
      [
        flat cluttered ui screen where every card button and heading competes for attention,
        arbitrary font sizes weights line heights lacking clear typographic hierarchy,
        long unreadable paragraph lines exceeding 75ch measure without contrast hierarchy,
      ]
    whenToUse: "Establish one unmistakable primary focal point per view using a constrained modular type ramp (4–6 semantic text roles: Display, H1–H3, Body, Caption), deliberate weight and contrast stepping (primary vs muted secondary copy), and readable `45ch–75ch` prose line length (`line-height: 1.5` body, `1.15–1.25` headings)."
    stopRule: "Never invent one-off pixel font sizes (`13px`, `15px`, `19px`) per component or style multiple competing elements on the same screen with primary bold/accent treatments."
  - patternName: 4px/8px Spatial Grid, Auto-Layout Alignment & Gestalt Proximity
    classification: UI & Design System Principle
    problemSignals:
      [
        inconsistent arbitrary padding margin magic numbers misaligned layout,
        gestalt proximity violation inner card padding larger than outer gap between cards,
        cramped interface lacking whitespace or common region grouping,
      ]
    whenToUse: "Quantize all padding, gaps, and margins to a 4px/8px spatial scale (`4, 8, 12, 16, 24, 32, 48, 64px`), align elements to a shared column/baseline axis, and enforce Gestalt Proximity & Common Region so internal spacing within a group is always tighter than external spacing between separate groups (`innerGap < outerGap`)."
    stopRule: "Never wrap every minor field in heavy nested borders and shadows when whitespace and tighter internal grouping communicate structure more cleanly."
  - patternName: 3-Tier Design Tokens, 60-30-10 Color Balance & WCAG 2.2 Contrast
    classification: UI & Design System Principle
    problemSignals:
      [
        hardcoded hex colors scattered across components breaking dark mode or theming,
        oversaturated rainbow ui lacking 60-30-10 neutral surface balance,
        low contrast text or color-only status badge failing WCAG AA 4.5:1,
      ]
    whenToUse: "Layer design tokens into Primitive (`--blue-600`) -> Semantic (`--color-accent-primary`, `--color-surface-elevated`, `--color-status-danger`) -> Component tokens; balance palettes via 60% neutral surfaces, 30% structural containers/secondary text, and 10% purposeful brand/CTA accent; enforce WCAG 2.2 AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text & UI controls/borders); and pair color status cues with icons or text labels."
    stopRule: "Never reference raw primitive palette hexes directly inside feature components or convey error/success state by color alone."
  - patternName: Hick's Law Choice Restraint, Single Primary CTA & Progressive Disclosure
    classification: UI & Design System Principle
    problemSignals:
      [
        multiple competing primary filled CTA buttons side by side causing decision paralysis,
        overwhelming settings form or dashboard dumping 20 advanced controls upfront,
        hicks law cognitive overload cluttered navigation bar,
      ]
    whenToUse: "Apply Hick's Law and Figma's 'Biased Toward Simplicity' principle: expose at most one filled Primary CTA per action zone (demoting secondary actions to outline/ghost buttons and destructive actions to confirmation-guarded danger variants), chunk navigation to 5–7 top-level items, and defer advanced options behind Progressive Disclosure (drawers, `<details>` Advanced panels, or stepped flows)."
    stopRule: "Do not bury high-frequency core tasks inside hidden overflow menus just to make a toolbar look minimalist—keep primary workflows 1 click away and hide only infrequent complexity."
  - patternName: Fitts's Law Touch Targets (>= 44x44px), Safe Destructive Zones & Affordance
    classification: UI & Design System Principle
    problemSignals:
      [
        tiny 20px icon button or close control hard to tap on mobile touch screens,
        delete or cancel button placed flush against primary save submit button,
        ambiguous flat text lacking clickable button or input affordance,
      ]
    whenToUse: "Size interactive hit areas to at least `44x44px` on touch/pointer viewports (`>= 24x24px` WCAG AA minimum with `>= 8px` separation gap), place high-frequency actions near the user's current locus of attention, separate irreversible destructive controls spatially from primary confirm buttons, and preserve unmistakable visual affordances (distinct input borders, cursor/hover cues, underlined or pill links)."
    stopRule: "Never shrink clickable hit boxes to raw 12–16px SVG icon bounds—pad the interactive `<button>` container to full target size even when the glyph is small."
  - patternName: Complete 8-State Interactive Matrix & Immediate System Feedback
    classification: UI & Design System Principle
    problemSignals:
      [
        ui component designed only for happy-path populated default state,
        missing empty state loading skeleton error recovery or focus-visible ring,
        layout shift jumping UI when async data or validation error appears,
      ]
    whenToUse: "Design and implement every interactive view and control across all 8 states—`Default`, `Hover`, `Focus-Visible` (high-contrast keyboard ring), `Active/Pressed`, `Loading` (width-locked button / CLS-free skeleton), `Disabled` (explained why, never silent), `Empty` (helpful zero-data onboarding + CTA), and `Error` (inline field message preserving user input + retry path)."
    stopRule: "Never remove `:focus-visible` outlines without providing an equally high-contrast (`>= 3:1`) custom focus indicator, and never clear a user's form inputs on submission failure."
  - patternName: Systematic Component Variants, Slot Composition & Consistent Mental Models
    classification: UI & Design System Principle
    problemSignals:
      [
        near-duplicate button card or modal components with inconsistent props and spacing,
        reinventing non-standard custom UI controls breaking Jakob's Law user expectations,
        boolean prop explosion on UI component instead of constrained variant matrix,
      ]
    whenToUse: "Follow Jakob's Law and Figma's 'Systematic & Predictable' principles: reuse one canonical component family parameterized by orthogonal variants (`intent: primary | secondary | ghost | danger`, `size: sm | md | lg`) plus slots/children composition, and keep terminology, icon meanings, and placement (e.g., Cancel left / Confirm right, search top) uniform across every screen."
    stopRule: "Never fork a parallel bespoke component for a one-off screen tweak when existing semantic tokens and variant slots express the intent."
  - patternName: Fluid Responsive Auto-Layout, Content Stress-Testing & Motion Restraint
    classification: UI & Design System Principle
    problemSignals:
      [
        fixed pixel width cards breaking or overflowing on long localized text or narrow viewports,
        janky decorative animation ignoring prefers-reduced-motion or slowing task completion,
        desktop-only layout collapsing awkwardly without responsive container rules,
      ]
    whenToUse: "Build fluid Figma Auto-Layout equivalents in CSS (`flex`/`grid`, `minmax()`, `clamp()`, container queries) rather than fixed pixel widths; stress-test every component against 0-char, 2x-length i18n strings (`text-overflow: ellipsis` / `overflow-wrap: anywhere`), and `200%` browser zoom; keep transitions purposeful (`120–240ms` ease-out on `transform`/`opacity`) and honor `prefers-reduced-motion: reduce`."
    stopRule: "Never hardcode fixed heights on text containers or add decorative `> 400ms` bounce animations to productivity workflows."
  - patternName: Content-First Deference, Aesthetic Integrity & Z-Axis Depth (Apple HIG)
    classification: UI & Design System Principle
    problemSignals:
      [
        heavy persistent chrome sidebars banners crowding out primary user content,
        over-decorated flashy gradients animations inside serious productivity utility UI,
        flat z-index soup lacking clear elevation layer separation between canvas sheet modal,
      ]
    whenToUse: "Apply Apple HIG Purpose, Deference, Depth & Aesthetic Integrity: let UI chrome step back so user content dominates the viewport, match visual tone to functional purpose (calm unobtrusive controls for productivity tools), and define a strict 3–4 level z-axis elevation scale (base canvas -> raised card -> sticky bar/popover -> modal sheet) using subtle surface contrast or backdrop blur rather than heavy borders."
    stopRule: "Never let navigation headers, toolbars, or promotional banners consume more than ~15–20% of the active viewport or add gratuitous visual chrome that competes with user content."
  - patternName: User Agency, Reversible Undo/Cancel Flows & Direct Manipulation (Apple HIG)
    classification: UI & Design System Principle
    problemSignals:
      [
        irreversible destructive delete or bulk edit with no undo toast or cancel path,
        clunky modal form dialog required for simple inline rename reorder or toggle,
        drag and drop gesture control inaccessible to keyboard or screen-reader users,
      ]
    whenToUse: "Honor Apple HIG Agency & Direct Manipulation: keep users in control with non-blocking Undo (`Cmd/Ctrl+Z` or timed Undo toast) for routine edits and abortable `Cancel` controls on long tasks, let users act directly on onscreen objects (inline rename, drag-to-reorder, live scrubbers) with immediate visual feedback, and always pair pointer/touch gestures with keyboard and button equivalents."
    stopRule: "Never interrupt routine reversible actions with nagging 'Are you sure?' confirmation modals when an immediate Undo path is safer and faster—reserve blocking confirmation dialogs strictly for truly irreversible high-blast-radius operations."
  - patternName: Responsible UX, Contextual Permissions & Zero Dark Patterns (Apple HIG)
    classification: UI & Design System Principle
    problemSignals:
      [
        requesting camera location notification permissions immediately on cold page load,
        dark pattern deceptive confirmshaming pre-checked opt-in or hidden cancel button,
        collecting unnecessary personal fields without transparent purpose explanation,
      ]
    whenToUse: "Follow Apple HIG Responsibility: request sensitive browser/OS permissions (`notifications`, `geolocation`, `camera`, `clipboard`) only in context at the moment the user triggers a feature needing them (explaining why and degrading gracefully if denied), practice data minimization with explicit opt-in defaults, and make unsubscribe/cancel/delete-account paths as clear and symmetric as sign-up."
    stopRule: "Never prompt for OS/browser permissions on initial page load, pre-check marketing/tracking boxes, or disguise secondary/opt-out choices with manipulative visual hierarchy."
  - patternName: Adaptive Flexibility: Dynamic Type (rem), Logical RTL Properties & Environmental Modes (Apple HIG)
    classification: UI & Design System Principle
    problemSignals:
      [
        hardcoded margin-left padding-right text-align left breaking RTL localization,
        fixed px font sizes or fixed container heights clipping user Dynamic Type text scaling,
        translucent glass blur or low-contrast theme ignoring prefers-contrast prefers-reduced-transparency,
      ]
    whenToUse: "Operationalize Apple HIG Flexibility across diverse environments and assistive settings: size typography and spacing in relative `rem`/`em` units so user font scaling (`Dynamic Type` / 200% text zoom) reflows cleanly, author layout directions exclusively with CSS Logical Properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`) for automatic LTR/RTL support, and adapt surfaces to `prefers-color-scheme`, `prefers-contrast: more`, and `prefers-reduced-transparency`."
    stopRule: "Never disable viewport pinch-to-zoom (`maximum-scale=1` / `user-scalable=no`) or hardcode physical `left`/`right` directional spacing in reusable UI components."
---

# UI Design Principles & Systematic Design Systems

Grounded in **Figma's UI Design Principles Resource Library**, **Apple's Human Interface Guidelines (HIG)** (_Purpose, Agency, Responsibility, Familiarity, Flexibility_ + _Clarity, Deference, Depth, Aesthetic Integrity, Direct Manipulation_), **Gestalt perception laws**, **Hick's / Fitts's / Jakob's Laws**, and **WCAG 2.2 AA** accessibility. Core rule: **Every visual decision (scale, space, color, state) must serve comprehension and task completion—zero decorative UI slop.**

## 1. Visual Hierarchy, Modular Type Ramp & Single Focal Point

- **One Focal Point Per View:** A user scanning any screen in 2 seconds should immediately identify the primary heading, key metric or content, and single primary action.
- **Constrained Type Ramp:** Define 4–6 semantic text roles (`display`, `h1`, `h2`, `h3`, `body`, `caption`) instead of arbitrary per-component pixel sizes. Keep body copy at `>= 16px` (`1rem`), prose width between `45ch` and `75ch`, body `line-height: 1.5`, and heading `line-height: 1.15–1.25`.
- **Two-Axis Emphasis:** Combine font weight (`600–700` vs `400`) with semantic ink contrast (`--ink-primary` vs `--ink-muted`) rather than relying on color alone.

## 2. 4px/8px Spatial Grid, Auto-Layout Alignment & Gestalt Proximity

- **Quantized Spacing Scale:** Lock every padding, margin, and gap to multiples of `4px`/`8px` (`4, 8, 12, 16, 24, 32, 48, 64px`).
- **Gestalt Proximity & Common Region:** Space inside a related group must always be strictly smaller than space separating distinct groups (`label-to-input: 4–6px < field-to-field: 16px < section-to-section: 32–48px`).
- **Whitespace Over Box Soup:** Prefer generous whitespace and alignment on a shared grid axis before wrapping every sub-group in heavy borders or drop shadows.

## 3. 3-Tier Design Tokens, 60-30-10 Color Balance & WCAG 2.2 Contrast

Separate palette values from semantic intent so light/dark themes and brand refreshes never require hunting raw hex codes across components:

```css
:root {
  --blue-600: #2563eb;
  --slate-50: #f8fafc;
  --slate-900: #0f172a;

  --color-surface-canvas: var(--slate-50);
  --color-ink-primary: var(--slate-900);
  --color-accent-primary: var(--blue-600);

  --button-primary-bg: var(--color-accent-primary);
}
```

- **60-30-10 Balance:** ~60% calm neutral background/canvas, ~30% elevated surfaces and secondary structure, ~10% high-contrast accent reserved for interactive focus and primary CTAs.
- **WCAG 2.2 AA Non-Negotiables:** Maintain `>= 4.5:1` contrast for normal text, `>= 3:1` for large text (`>= 24px` or `>= 19px` bold) and UI borders/icons, and always pair status colors with an icon or text label.

## 4. Hick's Law Choice Restraint, Single Primary CTA & Progressive Disclosure

| Action Role     | Visual Treatment                 | Usage Rule                                              |
| :-------------- | :------------------------------- | :------------------------------------------------------ |
| **Primary**     | High-contrast filled accent      | At most **one** per action zone or modal footer         |
| **Secondary**   | Subtle surface or 1px outline    | Supporting alternatives (`Cancel`, `Export`, `Back`)    |
| **Ghost**       | Transparent text + hover surface | Low-emphasis inline toolbar or table row actions        |
| **Destructive** | Semantic danger + confirmation   | Spatially separated from Primary; reversible or guarded |

- Limit top-level navigation to 5–7 clear items and move secondary/expert controls behind Progressive Disclosure (expandable `<details>`, side drawers, or stepped wizards).

## 5. Fitts's Law Touch Targets (`>= 44x44px`), Safe Destructive Zones & Affordance

- **Generous Hit Targets:** Pad every button, checkbox, tab, and icon-only control to at least `44x44px` on touch devices (`>= 24x24px` WCAG 2.2 AA minimum with `>= 8px` gap between adjacent targets).
- **Safe Destructive Spacing:** Keep irreversible `Delete` / `Reset` controls away from `Save` / `Continue` buttons so stray clicks never cause data loss.
- **Clear Affordance:** Interactive inputs and buttons must look unmistakably interactive (clear border/surface contrast, pointer/hover feedback, distinct link styling).

## 6. Complete 8-State Interactive Matrix & Immediate System Feedback

Every interactive component and screen must handle all 8 states before shipping:

1. **Default:** Clean resting state with clear affordance.
2. **Hover:** Immediate pointer feedback (`<= 150ms`) without layout shift.
3. **Focus-Visible:** High-contrast (`>= 3:1`) keyboard focus ring (`outline-offset: 2px`).
4. **Active / Pressed:** Subtle tactile acknowledgment on click/tap.
5. **Loading:** Width-locked button spinner or aspect-matched skeleton (delayed ~150ms to prevent flash).
6. **Disabled:** Visually muted and paired with an explanation of why it is unavailable.
7. **Empty:** Zero-data illustration/message with a direct next-step CTA.
8. **Error:** Inline field or banner guidance preserving user input and offering a clear recovery/retry action.

## 7. Systematic Component Variants, Slot Composition & Consistent Mental Models

- **Variant Matrix Over Boolean Soup:** Parameterize shared components with explicit orthogonal variants (`intent`, `size`, `state`) and composable slots (`iconStart`, `children`, `footer`) rather than `isPrimaryLargeBlueNoBorder` boolean flags.
- **Jakob's Law Consistency:** Respect established platform conventions (top/left navigation, consistent Cancel/Confirm button order, predictable `Esc` dismissal, uniform labels across every screen).

## 8. Fluid Responsive Auto-Layout, Content Stress-Testing & Motion Restraint

- **Fluid Auto-Layout in CSS:** Mirror Figma Auto Layout with `display: flex` / `grid`, `gap`, `minmax(0, 1fr)`, `clamp()`, and `@container` queries—never fixed pixel widths or fixed heights on text blocks.
- **Content & Zoom Stress-Testing:** Verify every layout with empty values, 2x-length localized strings (`overflow-wrap: anywhere` / `text-overflow: ellipsis`), and `200%` browser zoom.
- **Purposeful Motion:** Animate only compositor-friendly `transform` and `opacity` (`120–240ms` ease-out) to clarify spatial transitions, and disable or shorten motion under `@media (prefers-reduced-motion: reduce)`.

## 9. Content-First Deference, Aesthetic Integrity & Z-Axis Depth (Apple HIG)

- **Purpose & Deference:** Keep chrome restrained so user content owns the viewport (navigation bars and banners should stay compact, never crowding out the workspace).
- **Aesthetic Integrity:** Match visual energy to task seriousness—calm, quiet surfaces and predictable controls for productivity apps; expressive visuals only where immersion is the core product.
- **Explicit Z-Axis Depth Scale:** Replace arbitrary `z-index: 9999` values with 4 intentional elevation tiers:

| Elevation Tier  | Z-Index Token      | Surface Treatment & Role                                |
| :-------------- | :----------------- | :------------------------------------------------------ |
| **Base Canvas** | `--z-base: 0`      | Primary reading/work surface                            |
| **Raised Card** | `--z-raised: 10`   | Subtle surface tint + hairline border or soft shadow    |
| **Sticky/Pop**  | `--z-overlay: 100` | Sticky toolbars, dropdowns, popovers (subtle blur/tint) |
| **Modal Sheet** | `--z-modal: 1000`  | Top-layer `<dialog>` / sheets with dimmed backdrop      |

## 10. User Agency, Reversible Undo/Cancel & Direct Manipulation (Apple HIG)

- **Undo Over Nagging Modals:** For routine reversible actions (archive, move, edit, dismiss), apply immediately with a non-blocking Undo toast or `Cmd/Ctrl+Z` shortcut. Reserve blocking confirmation dialogs strictly for irreversible, high-blast-radius operations (deleting a workspace or billing account).
- **Abortable Long Operations:** Every upload, export, or multi-step workflow must show live progress and an immediate `Cancel` path.
- **Direct Manipulation + Keyboard Parity:** Prefer direct inline editing, drag-to-reorder, and live sliders over nested modal forms, while always providing keyboard/button equivalents (e.g., Move Up/Down buttons alongside drag handles).

## 11. Responsible UX, Contextual Permissions & Zero Dark Patterns (Apple HIG)

- **Just-in-Time Permissions:** Request `notifications`, `geolocation`, `camera`, or `clipboard` only when the user explicitly clicks a feature that requires it—explain the benefit first and degrade gracefully if declined.
- **Data Minimization & Symmetric Choices:** Default marketing/tracking checkboxes to unchecked, collect only fields strictly required for the task, and keep cancellation/unsubscribe/delete-account flows as clear and accessible as sign-up (zero confirmshaming or hidden opt-outs).

## 12. Adaptive Flexibility: Dynamic Type (`rem`), CSS Logical RTL & Environmental Modes (Apple HIG)

- **User Font Scaling (`Dynamic Type`):** Use `rem`/`em` typography and flexible container heights (`min-height`, never fixed `height` on text cards), and never block pinch-to-zoom (`user-scalable=no` / `maximum-scale=1`).
- **Automatic LTR/RTL via CSS Logical Properties & Environmental Adaptation:**

```css
.notice-banner {
  padding-inline: 1rem;
  padding-block: 0.75rem;
  border-inline-start: 4px solid var(--color-accent-primary);
  text-align: start;
}

@media (prefers-contrast: more) {
  .notice-banner {
    border: 2px solid currentColor;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .sticky-toolbar {
    backdrop-filter: none;
    background: var(--color-surface-canvas);
  }
}
```
