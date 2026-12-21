---
title: "Modern Web UI Components & Interactive How-To Recipes (Menus, Modals, Forms, Tables & Scrollspy)"
category: language
tags:
  [
    language,
    howto,
    ui-components,
    widgets,
    navbar,
    tabs,
    accordion,
    modal,
    carousel,
    forms,
    tables,
    scrollspy,
    dark-mode,
    frontend,
  ]
summary: "Modern accessible zero-slop recipes covering the full W3Schools How-To catalog: navbars/sidebars/dropdowns, ARIA tabs & <details> accordions, <dialog> modals & popover toasts, scroll-snap carousels & range comparison sliders, multi-step forms/clipboard/switches, filter/sortable tables, skeletons/progress, and IntersectionObserver scrollspy/theme toggles."
isCore: false
patterns:
  - patternName: "Navigation Bars, Off-Canvas Sidebars, Mega/Dropdown Menus & Breadcrumbs"
    classification: UI Component Idiom
    problemSignals:
      [
        "hover-only dropdown menu inaccessible to keyboard and touch users",
        "off-canvas sidebar drawer missing aria-expanded Esc close or focus return",
        "sticky navbar using window scroll listener instead of CSS position sticky",
        "breadcrumb navigation missing nav landmark ol list or aria-current page",
      ]
    whenToUse: 'Build sticky headers with CSS `position: sticky; top: 0`, trigger dropdowns and off-canvas drawers from `<button aria-expanded aria-controls>` (or native `popover`) with `Esc` dismissal and focus restoration, and mark breadcrumbs with `<nav aria-label="Breadcrumb"><ol>` + `aria-current="page"`.'
    stopRule: "Never rely exclusively on `:hover` to reveal dropdown or mega-menu links—keyboard and touch users cannot reach them."
  - patternName: "WAI-ARIA Roving-Tabindex Tabs, Native Accordions (<details>) & Tree Views"
    classification: UI Component Idiom
    problemSignals:
      [
        "custom JS accordion calculating scrollHeight instead of native details summary",
        "tab interface missing role tablist tabpanel aria-selected or roving tabindex arrow keys",
        "collapsible tree view using clickable divs instead of nested details or role tree",
      ]
    whenToUse: 'Use native `<details name="faq"><summary>` for accordions and collapsible sections, implement Tabs with `role="tablist"` / `role="tab"` / `role="tabpanel"` + roving `tabindex` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), and structure expandable hierarchies with nested `<details>` or WAI-ARIA `role="tree"`.'
    stopRule: "Do not animate accordion height with JS `setInterval` height polling—use CSS Grid `grid-template-rows: 0fr -> 1fr` or native `interpolate-size`."
  - patternName: "Native Modals (<dialog>), Popover API Tooltips & Non-Blocking Snackbars / Toasts"
    classification: UI Component Idiom
    problemSignals:
      [
        "custom div modal missing focus trap Esc close backdrop or scroll lock",
        "tooltip triggered only on hover invisible to keyboard focus-visible users",
        "toast snackbar notification stealing keyboard focus or disappearing before reading",
      ]
    whenToUse: 'Implement modals with `<dialog>` + `showModal()` (built-in top-layer backdrop, focus trap, `Esc` close, `overscroll-behavior: contain`), build lightweight popups/tooltips via native `popover="auto"` or `aria-describedby` shown on both `:hover` and `:focus-visible`, and render Toasts/Snackbars inside `role="status"` / `aria-live="polite"` pausing auto-dismiss on hover/focus.'
    stopRule: "Never steal keyboard focus when showing a transient toast or snackbar notification."
  - patternName: "Scroll-Snap Carousels / Slideshows, Lightbox Galleries & Range Comparison Sliders"
    classification: UI Component Idiom
    problemSignals:
      [
        "auto-advancing carousel slideshow without visible pause button violating WCAG",
        "modal lightbox gallery missing keyboard arrow navigation or figcaption",
        "before-after image comparison slider mouse-only inaccessible to keyboard users",
      ]
    whenToUse: 'Build carousels with CSS `scroll-snap-type: x mandatory` + Prev/Next buttons and slide indicators (banning unpausable auto-rotation and respecting `prefers-reduced-motion`), host image lightboxes inside `<dialog>` with `<figcaption>`, and drive before/after comparison sliders from a real `<input type="range">` updating a CSS `--split` `clip-path`.'
    stopRule: "Never auto-rotate a hero carousel via `setInterval` without a visible Pause control and automatic pause on hover/focus."
  - patternName: "Multi-Step Form Wizards, Password Visibility Toggle, Switch Controls & Clipboard API"
    classification: UI Component Idiom
    problemSignals:
      [
        "multi-step form wizard losing entered step state or skipping per-step validation",
        "password visibility toggle breaking autocomplete or missing aria-pressed label",
        "custom toggle switch built from clickable div instead of checkbox role switch",
        "copy to clipboard using deprecated document.execCommand copy instead of navigator.clipboard",
      ]
    whenToUse: 'Preserve state across multi-step wizard fieldsets with `<ol>` `aria-current="step"` and focus transfer to the new step heading, toggle password visibility with `<button type="button" aria-pressed>` preserving `autocomplete`, style `<input type="checkbox" role="switch">` for toggle switches, and copy text with `await navigator.clipboard.writeText(val)` + `aria-live` `"Copied!"` feedback.'
    stopRule: 'Never use deprecated `document.execCommand("copy")` when `navigator.clipboard.writeText` is available in secure contexts.'
  - patternName: "Debounced Filter Lists, Autocomplete Comboboxes & Sortable Responsive Tables"
    classification: UI Component Idiom
    problemSignals:
      [
        "sorting HTML table by O(n^2) DOM tr bubble-swap loop instead of sorting data array",
        "live search filter list firing heavy DOM work on every keystroke without debounce",
        "sortable table column missing button inside th or aria-sort state",
        "wide comparison table overflowing mobile viewport without scrollable wrapper",
      ]
    whenToUse: 'Debounce live `<input type="search">` filtering (150–250ms) with empty-state status text, use `<datalist>` (simple) or WAI-ARIA `role="combobox"` (async) for autocomplete, sort underlying data arrays with `Intl.Collator(undefined, { numeric: true })` triggered by `<th aria-sort><button type="button">`, and wrap wide tables in `overflow-x: auto` (`tabindex="0"`).'
    stopRule: "Never swap `<tr>` DOM nodes in a nested `while (switching)` loop—sort the in-memory data array once and re-render."
  - patternName: "Double-Submit-Safe Loading Buttons, CLS-Free Skeletons & Accessible Progress Bars"
    classification: UI Component Idiom
    problemSignals:
      [
        "async submit button allowing duplicate submissions or shrinking width when spinner shows",
        "flashing loading spinner on fast 80ms request or layout shift when content replaces loader",
        "custom div progress bar missing native progress element or aria-valuenow",
        "icon-only pill or split button missing accessible aria-label",
      ]
    whenToUse: 'Guard async submit buttons against double clicks while preserving width (`aria-busy="true"`), delay aspect-matched Skeleton shimmers by ~150ms to prevent flash on fast responses, use native `<progress value max>` (or `role="progressbar"` with `aria-valuenow`), build Star Ratings as radio inputs, and label every icon-only button via `aria-label`.'
    stopRule: "Never show a full-page blocking spinner for partial inline refreshes when a scoped skeleton or button indicator suffices."
  - patternName: "IntersectionObserver Scrollspy, Smooth Scroll-to-Top, Timelines & Flash-Free Theme Toggle"
    classification: UI Component Idiom
    problemSignals:
      [
        "window scroll listener calling getBoundingClientRect scrollspy causing layout thrashing",
        "dark mode toggle flashing white FOUC before JS bundle loads",
        "scroll-to-top smooth behavior ignoring prefers-reduced-motion",
      ]
    whenToUse: 'Drive Scrollspy active section highlighting (`aria-current="location"`) via `IntersectionObserver`, respect `prefers-reduced-motion` on `window.scrollTo`, structure timelines as semantic `<ol>` + `<time>` lists, and eliminate dark-mode FOUC with a tiny synchronous `<head>` script setting `document.documentElement.dataset.theme` from `localStorage` ?? `matchMedia` before first paint.'
    stopRule: "Never read `offsetTop` or `getBoundingClientRect()` synchronously inside an unthrottled `window` `scroll` event handler."
---

# Modern Web UI Components & Interactive How-To Recipes

Grounded in the complete W3Schools **How To** UI widget catalog (`w3schools.com/howto/`) modernized to **HTML5 native primitives (`<dialog>`, `<details>`, `popover`, `<progress>`), CSS Grid/Scroll-Snap/Sticky, `IntersectionObserver`, Clipboard API, and WAI-ARIA 1.2**.

## 1. Navbars, Off-Canvas Sidebars, Dropdowns & Breadcrumbs

- Use CSS `position: sticky; top: 0` for sticky headers instead of `window.onscroll` class toggles.
- Open off-canvas drawers and dropdown menus from `<button type="button" aria-expanded="false" aria-controls="nav-menu">` (or native `popover`), close on `Esc` or outside click, and return focus to the trigger button.
- Structure breadcrumbs as `<nav aria-label="Breadcrumb"><ol><li><a href="..." aria-current="page">...</a></li></ol></nav>`.

## 2. WAI-ARIA Tabs, Native Accordions (`<details>`) & Tree Views

- **Accordions:** Use native `<details name="faq"><summary>Question</summary><div class="panel">Answer</div></details>` (setting identical `name` gives exclusive single-open behavior natively with zero JS).
- **Tabs:** Implement `role="tablist"`, `role="tab"` (`aria-selected`, `aria-controls`), and `role="tabpanel"` with roving `tabindex` (`0` on active tab, `-1` on others) supporting `ArrowLeft`, `ArrowRight`, `Home`, and `End`.
- **Tree Views:** Prefer nested `<details>` for simple folder trees, or WAI-ARIA `role="tree"` / `role="treeitem"` (`aria-expanded`) for complex keyboard-navigable hierarchies.

## 3. Modals (`<dialog>`), Popover Tooltips & Snackbars / Toasts

- **Modals:** Use `<dialog>` + `dialog.showModal()` for automatic top-layer stacking, `::backdrop`, focus trapping, and `Esc` dismissal, with `overscroll-behavior: contain`.
- **Tooltips & Popups:** Use native `popover="auto"` for interactive popups, and reveal `aria-describedby` tooltips on **both** `:hover` and `:focus-visible` (dismissible via `Esc`).
- **Toasts / Snackbars:** Render inside a persistent `<div role="status" aria-live="polite">` container; never move focus into a toast and pause auto-dismiss timers on hover/focus.

## 4. Scroll-Snap Carousels, Lightboxes & Image Comparison Sliders

- **Carousels:** Use CSS `scroll-snap-type: x mandatory; overflow-x: auto;` paired with explicit Prev/Next `<button>`s and slide status text. Never auto-advance without a visible Pause button and `prefers-reduced-motion` check.
- **Lightboxes:** Open full-size gallery images inside `<dialog>` with `<figure>`/`<figcaption>` and Left/Right keyboard navigation.
- **Before/After Image Comparison Slider:** Back the divider with a real `<input type="range" min="0" max="100" value="50" aria-label="Compare before and after">` updating `--split: 50%` on a `clip-path: inset(0 calc(100% - var(--split)) 0 0)` overlay—giving full touch, mouse, and keyboard support.

## 5. Multi-Step Form Wizards, Password Toggle, Switch Controls & Copy-to-Clipboard

- **Multi-Step Wizards:** Keep all step values in state, validate the active step before advancing, mark progress with `<ol>` + `aria-current="step"`, and focus the next step's heading.
- **Password Toggle & Switch Controls:** Toggle password visibility via `<button type="button" aria-pressed="false" aria-label="Show password">` while preserving `autocomplete="current-password"`. Style toggle switches over `<input type="checkbox" role="switch">`.
- **Clipboard API:**

```ts
export async function copyToClipboard(text: string, statusEl: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    statusEl.textContent = "Copied to clipboard";
    return true;
  } catch {
    statusEl.textContent = "Copy failed";
    return false;
  }
}
```

## 6. Debounced Filter Lists, Autocomplete & Sortable Responsive Tables

- Debounce live `<input type="search">` filter inputs (150–250ms) and announce result counts or empty states.
- Use `<datalist>` for simple static suggestions or WAI-ARIA `role="combobox"` for rich async autocomplete.
- For sortable tables, place `<button type="button">` inside `<th aria-sort="ascending">`, sort the underlying data array with `new Intl.Collator(undefined, { numeric: true })` (never `O(n^2)` DOM `<tr>` bubble-swaps), and wrap wide tables in `<div class="table-scroll" tabindex="0">` (`overflow-x: auto`).

## 7. Loading Buttons, CLS-Free Skeletons, Progress Bars & Star Ratings

- Lock async submit buttons against double submission (`aria-busy="true"`) while keeping fixed button width to avoid layout shift.
- Delay Skeleton shimmers by ~150ms so fast responses do not flash, matching final content dimensions to keep CLS near `0`.
- Use `<progress value="60" max="100">` for determinate progress, `<fieldset>` radio groups for Star Ratings, and explicit `aria-label` on icon-only/pill/split buttons.

## 8. IntersectionObserver Scrollspy, Scroll-to-Top, Timelines & Flash-Free Dark Mode

```ts
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        updateActiveNavLink(entry.target.id);
      }
    }
  },
  { rootMargin: "-20% 0px -70% 0px" },
);
```

- Respect `window.matchMedia("(prefers-reduced-motion: reduce)").matches` before passing `behavior: "smooth"` to `window.scrollTo`.
- Structure chronological timelines with `<ol>` + `<time datetime="...">`.
- Prevent Dark Mode FOUC by running a tiny synchronous `<head>` script that reads `localStorage.getItem("theme")` falling back to `matchMedia("(prefers-color-scheme: dark)")` and sets `document.documentElement.dataset.theme` before first paint.
