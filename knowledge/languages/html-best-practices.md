---
title: "HTML5, Semantic Markup, Forms, Media, Web APIs & Accessibility Best Practices"
category: language
tags:
  [
    language,
    html,
    html5,
    semantics,
    forms,
    media,
    svg,
    canvas,
    web-apis,
    a11y,
    aria,
    wcag,
    frontend,
  ]
summary: "Comprehensive idiomatic HTML5 & WCAG/WAI-ARIA guide covering document head/metadata, semantic landmarks & native <dialog>/<details>, safe links/sandboxed iframes/responsive CLS-free images, accessible data tables & lists, forms & constraint validation, SVG vs HiDPI Canvas & captioned media, Web Storage/Workers/SSE/Geolocation APIs, and the First Rule of ARIA."
isCore: false
patterns:
  - patternName: "Document Head, UTF-8 Charset, Viewport, Script Defer/Module & Style Guide"
    classification: HTML Idiom
    problemSignals:
      [
        "missing html lang attribute or UTF-8 charset declaration in document head",
        "render-blocking synchronous script tag placed inside head without defer or module",
        "missing responsive viewport meta tag or unquoted mixed-case HTML attributes",
        "unescaped HTML entities or raw unencoded query parameters in href URLs",
      ]
    whenToUse: 'Start every HTML5 document with `<!DOCTYPE html>`, `<html lang="en">`, `<meta charset="UTF-8">` as the first `<head>` child, `<meta name="viewport" content="width=device-width, initial-scale=1">`, a descriptive `<title>` and favicon, non-blocking `<script type="module">` or `<script defer>`, lowercase tags with quoted attributes, and proper entity/URL encoding (`encodeURIComponent`).'
    stopRule: "Never disable pinch-to-zoom with `user-scalable=no` or `maximum-scale=1` in the viewport meta tag—it violates WCAG accessibility."
  - patternName: "Semantic Landmarks, Heading Hierarchy & Native Interactive Elements (<dialog> / <details>)"
    classification: HTML Idiom
    problemSignals:
      [
        "div soup instead of semantic main nav header footer article section landmarks",
        "skipped heading hierarchy jumping from h1 directly to h3 for visual sizing",
        "custom div modal or accordion re-implementing native dialog or details summary",
        "invalid HTML nesting putting block div inside p or interactive button inside anchor",
      ]
    whenToUse: "Structure pages with semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<aside>`, `<footer>`), maintain a sequential `<h1>`–`<h6>` outline (one `<h1>` per view), respect HTML content-model nesting (never nest `<button>` inside `<a>` or `<div>` inside `<p>`), use inline semantics (`<strong>`, `<em>`, `<time>`, `<code>`, `<pre>`, `<kbd>`, `<blockquote>`), and prefer native `<dialog>` (`showModal()`) and `<details>`/`<summary>` over JS-only `<div>` widgets."
    stopRule: "Never pick heading levels (`<h4>` vs `<h2>`) for font size—use CSS classes for visual scale and keep HTML heading levels strictly structural."
  - patternName: "Safe Hyperlinks, Sandboxed Iframes & Responsive CLS-Free Images (<picture> / srcset)"
    classification: HTML Idiom
    problemSignals:
      [
        "external target _blank link missing rel noopener noreferrer tabnabbing",
        "unsandboxed third-party iframe missing title or lazy loading",
        "img missing width height causing Cumulative Layout Shift CLS or missing alt",
        "shipping oversized unoptimized hero image without picture srcset sizes",
      ]
    whenToUse: 'Use `<a href>` strictly for URL navigation (never `<a href="#">` for actions—use `<button type="button">`), pair `target="_blank"` with `rel="noopener noreferrer"`, harden every `<iframe>` with `title`, `sandbox`, `loading="lazy"`, and `referrerpolicy="no-referrer"`, and prevent CLS on `<img>`/`<picture>` with explicit `width` + `height`, meaningful `alt` (or `alt=""` if decorative), `srcset`/`sizes`, and `loading="lazy"` below the fold (`fetchpriority="high"` on the LCP hero).'
    stopRule: 'Never add `loading="lazy"` onto the above-the-fold LCP hero image—lazy-loading the hero delays Largest Contentful Paint.'
  - patternName: "Accessible Data Tables (<caption>, <th scope>) & Semantic Lists (<ul>, <ol>, <dl>)"
    classification: HTML Idiom
    problemSignals:
      [
        "using html table for page layout instead of CSS Grid or Flexbox",
        "data table missing caption thead tbody or th scope col row headers",
        "rendering key-value metadata or list items as plain divs instead of ul ol dl",
      ]
    whenToUse: 'Reserve `<table>` strictly for tabular data with `<caption>`, `<thead>`, `<tbody>`, `<tfoot>`, `<colgroup>`, and explicit `<th scope="col">` / `<th scope="row">` headers; represent unordered collections with `<ul>`, ordered sequences with `<ol>`, and term/value metadata pairs with `<dl>` (`<dt>` + `<dd>`).'
    stopRule: "Avoid deeply nested `colspan`/`rowspan` mega-tables when two simpler tables or responsive card/list views keep reading order clear for screen readers."
  - patternName: "Accessible Forms, Explicit <label>, Fieldsets, Autocomplete & Input Constraints"
    classification: HTML Idiom
    problemSignals:
      [
        "form input missing explicit label or using placeholder in place of label",
        "non-submit button inside form accidentally triggering submit",
        "generic text input missing email tel number date autocomplete or fieldset legend",
        "client-only HTML5 required pattern constraint without server enforcement",
      ]
    whenToUse: 'Pair every control (`<input>`, `<textarea>`, `<select>`, `<datalist>`) with an explicit `<label for="...">`, group radio/checkbox sets in `<fieldset>` + `<legend>`, set `type="button"` on non-submit buttons inside `<form>`, choose native HTML5 input types (`email`, `url`, `tel`, `search`, `number`, `date`, `file`) + `autocomplete` tokens + constraint attributes (`required`, `minlength`, `maxlength`, `min`, `max`, `pattern`), and always re-validate on the server.'
    stopRule: 'Never use `placeholder` as a replacement for `<label>`, and never transmit sensitive credentials or mutating state via `<form method="get">`.'
  - patternName: "Vector SVG vs HiDPI Canvas Graphics & Accessible Captioned Media (<video> / <audio>)"
    classification: HTML Idiom
    problemSignals:
      [
        "blurry HTML5 canvas missing window.devicePixelRatio HiDPI scaling or fallback",
        "raster PNG icons instead of crisp inline SVG with viewBox and title or aria-hidden",
        "HTML5 video or audio missing WebVTT track captions or forcing unmuted autoplay",
      ]
    whenToUse: 'Use `<svg viewBox="...">` (`role="img"` + `<title>`, or `aria-hidden="true"` if decorative) for scalable icons, logos, and interactive diagrams, reserve `<canvas>` scaled by `window.devicePixelRatio` (with accessible fallback inside `<canvas>...</canvas>`) for high-density pixel/WebGL graphics, and provide `<source type="...">`, `<track kind="captions">`, `preload="metadata"`, and `playsinline` on `<video>`/`<audio>`.'
    stopRule: "Never auto-play unmuted `<video>` or `<audio>` without explicit user interaction, and never use `<canvas>` for selectable text or standard UI controls."
  - patternName: "HTML5 Web APIs Hygiene: Web Storage XSS Rule, Web Workers, SSE & Geolocation"
    classification: HTML Idiom
    problemSignals:
      [
        "storing JWT session token or secret in localStorage or sessionStorage XSS risk",
        "heavy synchronous computation freezing browser main thread instead of Web Worker",
        "using full WebSocket for one-way server stream instead of EventSource SSE",
        "prompting navigator.geolocation on page load without user gesture or drag drop keyboard fallback",
      ]
    whenToUse: "Restrict `localStorage` / `sessionStorage` to non-sensitive UI state wrapped in `try/catch` (keep auth tokens in `HttpOnly; Secure; SameSite` cookies), offload CPU-heavy work (> 50ms) to Web Workers, prefer `EventSource` (SSE) with teardown `.close()` for one-way server push streams, request `navigator.geolocation` only after user action over HTTPS with a timeout, and pair HTML5 Drag-and-Drop with keyboard-accessible move actions."
    stopRule: "Never store raw bearer JWTs, refresh tokens, or PII secrets inside `localStorage` or `sessionStorage`, where any XSS script can exfiltrate them."
  - patternName: "First Rule of ARIA, Keyboard Focus Order & WCAG Contrast / Landmark Accessibility"
    classification: HTML Idiom
    problemSignals:
      [
        "div or span with role button and tabindex instead of native HTML button",
        "positive tabindex=1 breaking natural DOM keyboard focus order",
        "missing skip-to-main link focus-visible outline aria-live status or aria-describedby error",
      ]
    whenToUse: 'Follow the First Rule of ARIA—use native semantic HTML (`<button>`, `<a>`, `<input>`, `<dialog>`) before adding `role` attributes, never set positive `tabindex` (`0` or `-1` only), keep visible `:focus-visible` outlines and a `<a class="skip-link" href="#main">` link, announce async feedback via `aria-live="polite"` / `role="status"` / `role="alert"`, and connect field errors via `aria-invalid="true"` + `aria-describedby`.'
    stopRule: "Never suppress focus outlines with `outline: none` unless replacing them with an equally high-contrast `:focus-visible` indicator."
---

# HTML5, Semantic Markup, Forms, Media, Web APIs & Accessibility Best Practices

Grounded in the complete HTML5 curriculum (document head/charset/viewport, elements/attributes, semantic landmarks, headings, links, images/`<picture>`, tables, lists, forms/input types/validation, SVG & Canvas graphics, `<video>`/`<audio>` media, HTML5 Web APIs, and WAI-ARIA / WCAG 2.2 accessibility). Clean HTML gives **accessibility, SEO, keyboard navigation, and Core Web Vitals performance for free**.

## 1. Document Head, UTF-8 Charset, Viewport, Script Loading & Style Guide

- **Mandatory `<head>` Order:** Put `<!DOCTYPE html>`, `<html lang="en">`, and `<meta charset="UTF-8">` first so the parser never restarts mid-stream, followed by `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<title>`, and `<link rel="icon">`.
- **Non-Blocking Scripts:** Load scripts via `<script type="module" src="...">` (deferred by default) or `<script defer src="...">`. Reserve `async` strictly for independent analytics scripts that do not depend on DOM or script execution order.
- **Style Guide & Encoding:** Use lowercase element/attribute names, double-quoted attribute values, HTML entities (`&lt;`, `&gt;`, `&amp;`, `&copy;`) for reserved text, and `encodeURIComponent(...)` when building query strings.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Order Dashboard — Acme</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <script type="module" src="/assets/app.js"></script>
  </head>
  <body>
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <main id="main-content"></main>
  </body>
</html>
```

## 2. Semantic Landmarks, Heading Hierarchy & Native Interactive Elements (`<dialog>` / `<details>`)

- **Landmarks Over `<div>` Soup:** Use `<header>`, `<nav aria-label="Primary">`, `<main>`, `<article>`, `<section>`, `<aside>`, and `<footer>`. Screen readers navigate directly by landmark regions.
- **Heading Outline & Content Model:** Use one `<h1>` per page and step sequentially (`<h2>` -> `<h3>` -> `<h4>`) without skipping levels for visual styling. Never nest block elements (`<div>`, `<section>`) inside `<p>` or interactive controls (`<button>`, `<a>`) inside another `<a>` or `<button>`.
- **Inline Semantics & Native Widgets:** Use `<strong>`, `<em>`, `<time datetime="2026-12-21">`, `<code>`, `<pre>`, `<kbd>`, `<samp>`, `<var>`, `<blockquote cite="...">`, and `<abbr title="...">`. Prefer native `<dialog>` (`dialog.showModal()` gives built-in `Esc` close, backdrop, and inert background) and `<details>`/`<summary>` over hand-rolled `<div>` modals and accordions.

## 3. Safe Hyperlinks, Sandboxed Iframes & Responsive CLS-Free Images (`<picture>` / `srcset`)

- **Links Navigate, Buttons Act:** Use `<a href="/orders">` for URLs and `<button type="button">` for in-page actions—never `<a href="#">` or `<div onclick>`. Always pair `target="_blank"` with `rel="noopener noreferrer"`.
- **Sandboxed `<iframe>`s:** Always include a descriptive `title`, explicit `sandbox="allow-scripts allow-same-origin"` (granting minimal capabilities), `loading="lazy"`, and `referrerpolicy="no-referrer"`.
- **CLS-Free Responsive Images:** Always declare `width` and `height` so the browser reserves aspect ratio before download, provide meaningful `alt` text (`alt=""` for purely decorative images), use `loading="lazy" decoding="async"` below the fold (`fetchpriority="high"` on the LCP hero image), and serve modern formats via `<picture>` + `srcset`/`sizes`:

```html
<picture>
  <source
    type="image/avif"
    srcset="/img/hero-800.avif 800w, /img/hero-1600.avif 1600w"
    sizes="100vw"
  />
  <source
    type="image/webp"
    srcset="/img/hero-800.webp 800w, /img/hero-1600.webp 1600w"
    sizes="100vw"
  />
  <img
    src="/img/hero-1600.jpg"
    alt="Warehouse fulfillment line"
    width="1600"
    height="900"
    fetchpriority="high"
  />
</picture>
```

## 4. Accessible Data Tables (`<caption>`, `<th scope>`) & Semantic Lists (`<ul>`, `<ol>`, `<dl>`)

- **Tabular Data Only:** Never use `<table>` for layout (use CSS Grid/Flexbox). Structure real tables with `<caption>`, `<thead>`, `<tbody>`, `<tfoot>`, `<colgroup>`/`<col>`, and explicit `<th scope="col">` / `<th scope="row">`.
- **Choose the Right List:** Use `<ul>` for unordered sets, `<ol>` for ordered steps/rankings, and `<dl>` (`<dt>` term + `<dd>` definition) for key-value metadata summaries.

## 5. Accessible Forms, Explicit `<label>`, HTML5 Input Types & Constraint Validation

- **Explicit Labels & Fieldsets:** Connect every `<input>`, `<textarea>`, `<select>` (`<optgroup>`/`<option>`), and `<datalist>` to an explicit `<label for="...">`—never rely on `placeholder` as a label. Wrap related radio/checkbox groups in `<fieldset>` + `<legend>`, and use `<output for="...">` for calculated results.
- **Explicit Button Types & HTTP Methods:** Every non-submit `<button>` inside a `<form>` MUST set `type="button"` (the default is `"submit"`). Use `method="post"` for state mutations (`enctype="multipart/form-data"` for `<input type="file">`) and `method="get"` for bookmarkable searches.
- **HTML5 Types, Autocomplete & Validation:** Pick exact input types (`email`, `url`, `tel`, `search`, `number`, `date`, `time`, `range`, `color`, `password`), add `autocomplete` tokens (`email`, `current-password`, `one-time-code`) and constraint attributes (`required`, `minlength`, `maxlength`, `min`, `max`, `step`, `pattern`), and **always re-validate on the server**.

```html
<form action="/checkout" method="post">
  <fieldset>
    <legend>Contact Details</legend>
    <label for="customer-email">Email</label>
    <input
      id="customer-email"
      name="email"
      type="email"
      autocomplete="email"
      required
      aria-describedby="email-hint"
    />
    <p id="email-hint">Receipts are sent to this address.</p>
  </fieldset>
  <button type="button" id="cancel-btn">Cancel</button>
  <button type="submit">Place Order</button>
</form>
```

## 6. Vector SVG vs HiDPI Canvas Graphics & Accessible Captioned Media (`<video>` / `<audio>`)

- **SVG vs Canvas:** Use `<svg viewBox="0 0 24 24">` (`role="img"` + `<title>` for meaningful graphics, `aria-hidden="true"` for decorative icons) for crisp, resolution-independent UI icons and diagrams. Use `<canvas>` scaled by `window.devicePixelRatio` (with accessible fallback text/data inside `<canvas>...</canvas>`) for high-frame-rate games, pixel shaders, or massive scatter plots.
- **Accessible `<video>` & `<audio>`:** Provide `<source type="...">` codecs, `<track kind="captions" src="captions.vtt" srclang="en" label="English" default>`, `controls`, `preload="metadata"`, and `playsinline`. Never force unmuted `autoplay`.

## 7. HTML5 Web APIs: Web Storage Security, Web Workers, SSE, Geolocation & Drag-and-Drop

- **Web Storage XSS Rule (`localStorage` / `sessionStorage`):** Store only non-sensitive UI preferences or drafts wrapped in `try/catch` (`QuotaExceededError` / private browsing). **Never store JWTs, session tokens, or PII secrets in `localStorage`**—use `HttpOnly; Secure; SameSite` cookies instead.
- **Web Workers:** Move heavy parsing, compression, or cryptographic tasks (`> 50ms`) off the UI thread into `new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })` so Interaction to Next Paint (INP) stays smooth.
- **Server-Sent Events (`EventSource`):** Prefer SSE over WebSockets for unidirectional server-to-client feeds (automatic reconnect, standard HTTP/2 multiplexing), and always call `source.close()` on teardown.
- **Geolocation & Drag-and-Drop:** Request `navigator.geolocation.getCurrentPosition(...)` only on an explicit user click over HTTPS with `timeout` and error callbacks. Whenever implementing HTML5 Drag-and-Drop (`draggable="true"`, `dragstart`/`dragover`/`drop`), provide equivalent keyboard move buttons for non-pointer users.

## 8. First Rule of ARIA, Keyboard Focus Order & WCAG Landmark Accessibility

1. **First Rule of ARIA:** Never recreate native controls with `<div role="button" tabindex="0">` when `<button>`, `<a>`, `<input>`, `<select>`, or `<dialog>` provides built-in keyboard, focus, and screen-reader behavior.
2. **Focus & Tab Order:** Never use positive `tabindex="1"` (use only `0` to include in natural order or `-1` for programmatic focus). Preserve high-contrast `:focus-visible` outlines and provide a skip-to-main link.
3. **Live Regions & Error Binding:** Announce async status updates with `role="status"` / `aria-live="polite"` (or `role="alert"` for urgent errors), and bind form field errors with `aria-invalid="true"` + `aria-describedby="error-id"`.
