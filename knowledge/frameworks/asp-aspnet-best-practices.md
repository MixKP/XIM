---
title: "ASP & ASP.NET Best Practices: Razor Layouts, ASP.NET Core 8/9+ & Legacy Classic ASP / WebForms / Web Pages / MVC 5 Refactoring"
category: framework
tags:
  [
    framework,
    asp,
    classic-asp,
    aspnet,
    aspnetcore,
    razor,
    razor-pages,
    webpages,
    webforms,
    mvc,
    layout,
    legacy-refactoring,
    yarp,
    backend,
  ]
summary: "Comprehensive ASP & ASP.NET playbook grounded in the complete W3Schools ASP / ASP.NET Web Pages / Razor / WebForms / MVC curriculum and modern ASP.NET Core 8/9+, built for refactoring legacy Classic ASP (.asp), WebForms (.aspx/.Master/ViewState), ASP.NET Web Pages (_Layout.cshtml/_PageStart/@RenderPage/Database.Open), and MVC 5 into clean Razor Pages, ViewComponents, Tag Helpers, EF Core/Dapper, Claims Auth, and YARP Strangler-Fig architectures."
isCore: false
patterns:
  - patternName: "5-Generation ASP / ASP.NET Era Firewall & Construct Translation Matrix"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "mixing Classic ASP VBScript syntax or WebForms ViewState controls into ASP.NET Core"
      - "calling removed ASP.NET Web Pages RenderPage Database.Open or MVC 5 Html.Action in ASP.NET Core"
      - "confused between ASP.NET Web Pages Razor WebMatrix, WebForms Master Pages, MVC 5, and ASP.NET Core Razor Pages"
    whenToUse: "Identify which of the 5 Microsoft web generations the workspace belongs to (Classic ASP .asp, WebForms .aspx/.Master, ASP.NET Web Pages .cshtml/_PageStart, MVC 5 System.Web.Mvc, or ASP.NET Core 8/9+) before editing, and translate legacy constructs 1-to-1 using the era matrix."
    stopRule: "Never emit System.Web, RenderPage, Html.Action, BundleConfig, ViewState, or Classic ASP <% ... %> VBScript syntax inside an ASP.NET Core 8/9+ project."
  - patternName: "Layout Architecture Refactoring: _ViewStart, _Layout, @RenderBody, @RenderSectionAsync, <partial> & ViewComponents"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "duplicated HTML header footer navigation boilerplate or fragile Classic ASP #include split across pages"
      - "legacy ASP.NET Web Pages _PageStart.cshtml RenderPage or WebForms Master Page ContentPlaceHolder migration"
      - "synchronous Html.Partial blocking thread pool or MVC 5 Html.Action ChildAction querying database inside _Layout.cshtml"
      - "untyped PageData ViewBag magic keys or missing required: false on RenderSection throwing InvalidOperationException"
    whenToUse: "Centralize layout assignment in Pages/_ViewStart.cshtml and Tag Helpers in Pages/_ViewImports.cshtml, keep Pages/Shared/_Layout.cshtml outside wwwroot/ with one @RenderBody() and optional @RenderSectionAsync('Scripts', required: false), replace pure markup @RenderPage/#include/.ascx with <partial name='...' model='...' />, and replace data-fetching widgets or @Html.Action with strongly typed ViewComponents (<vc:... />)."
    stopRule: "Never inject DbContext directly into _Layout.cshtml or call synchronous @Html.Partial / removed @RenderPage in ASP.NET Core."
  - patternName: "Thin Logic-Free Razor Views, Context-Aware Encoding & JSON Data Islands (Zero XSS)"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "hundreds of lines of inline SQL or business branching inside @{ ... } cshtml or Classic ASP <% ... %> template"
      - "reflected or stored XSS from unencoded Classic ASP <%= Request.QueryString %> or Razor @Html.Raw on user input"
      - "string-interpolated C# values inside inline <script> tags breaking JS escaping or CSP"
    whenToUse: "Move all queries, business rules, and input parsing out of .cshtml/.asp templates into PageModel/Controller + domain services, rely on automatic Razor @ HTML encoding (or Server.HTMLEncode in maintained Classic ASP), ban @Html.Raw on untrusted data, and pass server state to browser JS via <script type='application/json'> with @Json.Serialize(...)."
    stopRule: "Never execute database queries inside a Razor view or pass unvalidated user/database strings into @Html.Raw(...)."
  - patternName: "Startup, Folders & Config Modernization: Global.asa / _AppStart / App_Code / Web.config -> Program.cs, DI & Validated IOptions<T>"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "legacy _AppStart.cshtml Global.asa Global.asax Application_OnStart or App_Code static god-helpers"
      - "storing mutable databases or files inside App_Data under web root alongside public static files"
      - "scattered Web.config appSettings or ConfigurationManager string lookups failing lazily at runtime"
      - "putting per-folder authentication redirects inside _PageStart.cshtml instead of authorization conventions"
    whenToUse: "Replace Global.asa/Global.asax/_AppStart with Program.cs DI + middleware, replace App_Code static helpers with constructor-injected scoped services, enforce folder access via AuthorizeFolder/policies instead of _PageStart.cshtml, move public assets to wwwroot/ and data to managed DB/object storage, and bind appsettings.json + secrets via AddOptions<T>().ValidateDataAnnotations().ValidateOnStart()."
    stopRule: "Never store production secrets or database files under wwwroot/ or App_Data/, and never leave authorization logic inside _ViewStart.cshtml."
  - patternName: "Forms, Postbacks & ViewState Refactoring: Typed PageModel Input DTOs, Validation, Anti-Forgery & Post-Redirect-Get"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "WebForms <form runat='server'> ViewState postback bloat or UpdatePanel full page lifecycle overhead"
      - "untyped Request.Form or Request['key'] parameter pollution and IsPost boilerplate without CSRF protection"
      - "mass assignment over-posting binding EF Core entity directly to BindProperty or controller action"
      - "duplicate form submission on browser refresh due to missing Post-Redirect-Get after POST"
    whenToUse: "Refactor legacy IsPost and WebForms postbacks into Razor Pages PageModel handlers (OnGetAsync / OnPostAsync / named handlers) binding dedicated Input DTOs via [BindProperty], validate with DataAnnotations/FluentValidation + Tag Helpers (asp-for, asp-validation-for), enforce automatic anti-forgery tokens, and return RedirectToPage (Post-Redirect-Get) on every mutating POST."
    stopRule: "Never bind persistence/EF entities directly to [BindProperty] or allow [BindProperty(SupportsGet = true)] on state-mutating models."
  - patternName: "Data Access, WebGrid, Chart, File & Email Helper Refactoring (ADODB / Database.Open -> EF Core / Dapper Async)"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "Classic ASP ADODB string-concatenated SQL injection or leaked unclosed Recordset COM objects"
      - "ASP.NET Web Pages Database.Open dynamic rows or WebGrid loading entire table into memory to paginate"
      - "Server.MapPath path traversal on user-supplied filename or GDI+ Chart.Write blocking web threads"
      - "synchronous WebMail.Send or CDOSYS SMTP calls blocking HTTP request threads and losing mail on failure"
    whenToUse: "Extract SQL into injected repositories using parameterized EF Core (.AsNoTracking() + DTO projections) or Dapper CommandDefinition with CancellationToken, replace WebGrid with database-paged semantic <table> partials and allowlisted sort columns, replace Chart.Write with JSON + client charts, stream size/signature-checked IFormFile uploads to Guid keys outside wwwroot/, and offload email to an async outbox/background queue."
    stopRule: "Never concatenate user input into SQL or ORDER BY clauses, never trust IFormFile.FileName for disk paths, and never send SMTP synchronously inside an HTTP handler."
  - patternName: "Authentication, Session & Legacy Hardening: Session('UserId') & SimpleMembership -> Claims Cookies / Identity & Classic ASP Defense"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "in-process IIS Session('UserId') or Session['Cart'] breaking load balancers and serializing concurrent AJAX requests"
      - "legacy WebSecurity SimpleMembership MD5 SHA1 passwords or cookies missing HttpOnly Secure SameSite"
      - "maintaining live Classic ASP VBScript pages without Option Explicit or parameterized ADODB.Command"
    whenToUse: "Migrate Session('UserId') and WebSecurity SimpleMembership to ASP.NET Core Data-Protection HttpOnly/Secure/SameSite Cookie Authentication, ASP.NET Core Identity (with seamless password rehash on login), or OIDC claims policies, store durable state in DB/Redis instead of sticky Session, and harden any still-live Classic ASP files with Option Explicit, ADODB.Command CreateParameter, and Server.HTMLEncode."
    stopRule: "Never store authentication identity or large DataTables in in-process IIS Session, and never deploy legacy Classic ASP fixes without Option Explicit and parameterized ADODB.Command."
  - patternName: "Incremental Legacy Refactoring Strategy: YARP Strangler-Fig Proxy, System.Web Adapters & Vertical Slice Cutover"
    classification: "ASP / ASP.NET Idiom"
    problemSignals:
      - "risky big-bang rewrite freezing legacy Classic ASP WebForms or MVC 5 production features for months"
      - "migrating legacy ASP.NET app to ASP.NET Core without sharing authentication cookies or session state across cutover"
      - "refactoring legacy WebForms or Classic ASP routes without characterization tests locking existing HTTP behavior"
    whenToUse: "Refactor legacy Classic ASP, WebForms, Web Pages, and MVC 5 incrementally: lock behavior with HTTP/Playwright characterization tests, front the legacy IIS app with an ASP.NET Core YARP ReverseProxy, unify the visual _Layout.cshtml shell and share auth/session via Microsoft.AspNetCore.SystemWebAdapters (or shared cookie/Redis bridge), extract domain/data libraries first, and cut over vertical route slices leaf-to-root."
    stopRule: "Never attempt a big-bang rewrite of a live legacy ASP/ASP.NET monolith when YARP Strangler-Fig routing lets you ship migrated routes safely one slice at a time."
---

# ASP & ASP.NET Best Practices: Razor Layouts, ASP.NET Core 8/9+ & Legacy Refactoring

Grounded in the complete W3Schools **ASP & ASP.NET** curriculum (`webpages_layout.asp`, ASP.NET Web Pages Razor, Classic ASP `.asp`, ASP.NET WebForms `.aspx`, and ASP.NET MVC) upgraded to **ASP.NET Core 8/9+**. Use this guide both when authoring modern Razor Pages / MVC apps and when **refactoring legacy Classic ASP, WebForms, Web Pages, or MVC 5 codebases** incrementally without breaking production.

---

## 1. 5-Generation ASP / ASP.NET Era Firewall & Construct Translation Matrix

Microsoft's web stack spans five distinct eras. Mixing syntax across eras is the #1 cause of broken legacy refactors. Identify the exact source era first, then translate constructs 1-to-1 into **ASP.NET Core 8/9+**:

| Concern               | Classic ASP (`.asp`, VBScript)         | WebForms (`.aspx`, `.Master`)                | ASP.NET Web Pages (Razor v1-v3)          | ASP.NET MVC 3-5 (`System.Web.Mvc`)             | Modern ASP.NET Core 8/9+ (Target)                                       |
| --------------------- | -------------------------------------- | -------------------------------------------- | ---------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------- |
| **Layout Shell**      | `<!-- #include virtual="/inc/..." -->` | `Site.Master` + `MasterPageFile`             | `Shared/_Layout.cshtml`                  | `Views/Shared/_Layout.cshtml`                  | `Pages/Shared/_Layout.cshtml` or `Views/Shared/_Layout.cshtml`          |
| **Main Body Slot**    | Split header/footer includes           | `<asp:ContentPlaceHolder>` + `<asp:Content>` | `@RenderBody()`                          | `@RenderBody()`                                | `@RenderBody()`                                                         |
| **Default Layout**    | Repeated `#include` per `.asp`         | `web.config <pages masterPageFile>`          | `_PageStart.cshtml`                      | `_ViewStart.cshtml`                            | `Pages/_ViewStart.cshtml` + `Pages/_ViewImports.cshtml`                 |
| **Named Slots**       | None (global variables)                | Multiple `<asp:ContentPlaceHolder>`          | `@RenderSection("name", false)`          | `@RenderSection("name", required: false)`      | `@await RenderSectionAsync("Scripts", required: false)`                 |
| **Reusable Partials** | `<!-- #include file="..." -->`         | `.ascx` User Control + `<%@ Register %>`     | `@RenderPage("~/Shared/_Header.cshtml")` | `@Html.Partial` / `@Html.Action` (ChildAction) | `<partial name="_Header" />` (markup) or `<vc:... />` (`ViewComponent`) |
| **App Startup**       | `Global.asa` (`Application_OnStart`)   | `Global.asax.cs` (`Application_Start`)       | `_AppStart.cshtml`                       | `Global.asax.cs` + `App_Start/*Config.cs`      | `Program.cs` (`WebApplication.CreateBuilder`) + Middleware              |
| **Configuration**     | Hardcoded / `Global.asa`               | `Web.config` (`<appSettings>`)               | `Web.config`                             | `Web.config`                                   | `appsettings.json` + Env/Secrets + validated `IOptions<T>`              |
| **Forms & Input**     | `Request.Form("x")`                    | `<form runat="server">` + `__VIEWSTATE`      | `IsPost` + `Request.Form["x"]`           | Controller action + `@Html.BeginForm`          | Razor Pages `PageModel` `[BindProperty]` DTO + Tag Helpers              |
| **Data Access**       | `ADODB.Connection` / `Recordset`       | `SqlDataSource` / code-behind `SqlCommand`   | `Database.Open("...")` (`dynamic` rows)  | EF 6 (`ObjectContext`/`DbContext`)             | Injected **EF Core** (`.AsNoTracking()`) or **Dapper** async            |
| **Auth & State**      | `Session("UserId")`                    | `FormsAuthentication` + `Session`            | `WebSecurity` (`SimpleMembership`)       | ASP.NET Identity 2 + OWIN                      | Cookie Auth / ASP.NET Core Identity / OIDC + Claims Policies            |

---

## 2. Layout Architecture Refactoring (`webpages_layout.asp` -> Modern ASP.NET Core)

Legacy layout bugs fall into four buckets: duplicated HTML across pages, broken `#include` open/close tag splits, database queries hidden inside partials (`@RenderPage` / `@Html.Action` / `.ascx`), and untyped `PageData` / `ViewBag` magic keys.

**Core Rules for Clean Layout Refactoring:**

- **Protect template files by directory, not only leading `_`:** In legacy ASP.NET Web Pages (`webpages_layout.asp`), prefixing `_Layout.cshtml`, `_Header.cshtml`, or `_PageStart.cshtml` with `_` prevented IIS from serving them directly. In ASP.NET Core, **static files under `wwwroot/` are served regardless of leading `_`**. Always keep `_Layout.cshtml` and partials under `Pages/Shared/` or `Views/Shared/` (outside `wwwroot/`).
- **Centralize default layout in `_ViewStart.cshtml` & Tag Helpers in `_ViewImports.cshtml`:** Never repeat `Layout = "~/Shared/_Layout.cshtml";` in every content page. Declare it once in `Pages/_ViewStart.cshtml`, and let individual pages override only when needed (e.g., `Layout = "_PrintLayout";` or `Layout = null;` for HTMX/AJAX fragments).
- **One `@RenderBody()` + optional `@await RenderSectionAsync(..., required: false)`:** Every layout calls `@RenderBody()` exactly once. Always pass `required: false` on optional sections (`Styles`, `Scripts`, `Breadcrumb`) so content pages that omit `@section Scripts` do not crash at runtime with `InvalidOperationException`.
- **Replace `@RenderPage`, `#include`, `.ascx`, and `@Html.Action` cleanly:**
  - **Pure presentation markup (no DB/service calls):** Use `<partial name="_NavBar" model="Model.Nav" />` or `@await Html.PartialAsync("_NavBar", Model.Nav)`. Never use synchronous `@Html.Partial(...)` (can starve the ASP.NET Core thread pool under load).
  - **Widgets that need services or DB data (cart badge, notifications, user menu):** Replace legacy `@RenderPage` DB calls, WebForms `.ascx` controls, and MVC 5 `@Html.Action` child actions with a strongly typed **`ViewComponent`** (`InvokeAsync`) invoked via `<vc:cart-badge />` or `@await Component.InvokeAsync("CartBadge")`.
- **Replace untyped `PageData` / `ViewBag` & legacy `BundleConfig`:** Pass explicit strongly typed `@model` ViewModels or `PageModel` properties. Replace `@Styles.Render` / `@Scripts.Render` (`System.Web.Optimization`) with `wwwroot/` assets and `asp-append-version="true"` cache-busting (or a Vite/esbuild asset manifest).

**Before: Legacy ASP.NET Web Pages (`webpages_layout.asp` + `_PageStart.cshtml` + `@RenderPage`)**

```cshtml
@* Legacy _PageStart.cshtml *@
@{
    Layout = "~/Shared/_Layout.cshtml";
    if (!WebSecurity.IsAuthenticated && Request.Url.AbsolutePath.StartsWith("/Admin")) {
        Response.Redirect("~/Login.cshtml");
    }
}

@* Legacy Shared/_Layout.cshtml *@
<!DOCTYPE html>
<html>
<head>
    <title>@Page.Title</title>
</head>
<body>
    @RenderPage("~/Shared/_Header.cshtml")
    <div id="main">@RenderBody()</div>
    @RenderSection("scripts")
    @RenderPage("~/Shared/_Footer.cshtml")
</body>
</html>
```

**After: Refactored ASP.NET Core 8/9+ Layout (`_ViewImports`, `_ViewStart`, `_Layout` & `ViewComponent`)**

```cshtml
@* Pages/_ViewImports.cshtml *@
@using Acme.Web.Pages
@using Acme.Web.ViewComponents
@addTagHelper *, Microsoft.AspNetCore.Mvc.TagHelpers
@addTagHelper *, Acme.Web

@* Pages/_ViewStart.cshtml *@
@{
    Layout = "_Layout";
}

@* Pages/Shared/_Layout.cshtml *@
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>@ViewData["Title"] - Acme Portal</title>
    <link rel="stylesheet" href="~/css/site.css" asp-append-version="true" />
    @await RenderSectionAsync("Styles", required: false)
</head>
<body>
    <header>
        <partial name="_TopNav" />
        <vc:cart-badge />
    </header>
    <main id="main-content">
        @RenderBody()
    </main>
    <partial name="_Footer" />
    <script src="~/js/site.js" asp-append-version="true" defer></script>
    @await RenderSectionAsync("Scripts", required: false)
</body>
</html>
```

```csharp
public sealed class CartBadgeViewComponent(ICartSummaryQuery cartQuery) : ViewComponent
{
    public async Task<IViewComponentResult> InvokeAsync()
    {
        var itemCount = await cartQuery.GetItemCountAsync(
            HttpContext.User,
            HttpContext.RequestAborted);
        return View(new CartBadgeViewModel(itemCount));
    }
}
```

---

## 3. Thin Logic-Free Razor Views, Context-Aware Encoding & JSON Data Islands (Zero XSS)

Legacy `.asp` and `.cshtml` Web Pages files commonly accumulate hundreds of lines of inline SQL, pricing rules, `Request.Form` parsing, and `Response.Redirect` calls above the `<html>` tag.

- **Extract all logic out of `.cshtml` / `.asp`:** A Razor view must contain **zero** database queries, **zero** service orchestration, and **zero** `Request.Form` parsing. Move data loading into `PageModel.OnGetAsync` (Razor Pages) or a thin Controller action returning a strongly typed `record` ViewModel.
- **Automatic HTML encoding vs XSS bans:**
  - Razor `@Model.DisplayName` HTML-encodes automatically. Never wrap user-controlled or database-sourced strings in `@Html.Raw(...)`. If rich HTML is genuinely required, sanitize it server-side with an allowlist HTML sanitizer before rendering.
  - In still-live Classic ASP `.asp` pages, wrap **every** dynamic output in `Server.HTMLEncode(...)` (`<%= Server.HTMLEncode(rs("CustomerName")) %>`) — raw `<%= ... %>` is an immediate XSS hole.
- **CSP-safe JSON Data Islands (no inline JS string interpolation):** Never write `const userName = "@Model.Name";` inside a `<script>` tag. Serialize a minimal DTO into a `<script type="application/json">` element and read it from an external JS module:

```cshtml
<script id="order-bootstrap-data" type="application/json">
    @Json.Serialize(Model.ClientState)
</script>
```

---

## 4. Startup, Folders & Config Modernization (`Global.asa` / `_AppStart` / `App_Code` / `Web.config` -> `Program.cs`)

Legacy W3Schools `webpages_folders.asp` and `webpages_global.asp` rely on magic folders (`App_Code`, `App_Data`, `Bin`), `Global.asa`/`Global.asax`, `_AppStart.cshtml`, `_PageStart.cshtml`, and XML `Web.config`. Map each one cleanly:

| Legacy Artifact                         | Risk / Limitation                                                       | Modern ASP.NET Core Replacement                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `App_Code/*.cs` static helpers          | Global mutable state, untestable static coupling                        | Constructor-injected scoped/singleton services registered in `Program.cs`                         |
| `App_Data/*.mdb` / `.sdf` / local files | Mutable DB/files inside web root; breaks containers & horizontal scale  | Managed PostgreSQL / SQL Server + S3 / Azure Blob storage; keep public static files in `wwwroot/` |
| `_AppStart.cshtml` / `Global.asa(x)`    | Hidden startup side effects, blocking sync DB init, `Application.Lock`  | `Program.cs` DI registration, middleware pipeline, `IHostedService` / health checks               |
| `_PageStart.cshtml` folder auth checks  | Easy to bypass via nested subfolders or typos in path string checks     | `options.Conventions.AuthorizeFolder("/Admin", "RequireAdmin")` + `[Authorize]` attributes        |
| `Web.config` `<appSettings>`            | Weakly typed string lookups (`ConfigurationManager`), runtime surprises | `appsettings.json` + Env/KeyVault + `AddOptions<T>().BindConfiguration(...).ValidateOnStart()`    |

```csharp
builder.Services
    .AddOptions<BillingOptions>()
    .BindConfiguration(BillingOptions.SectionName)
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddRazorPages(options =>
{
    options.Conventions.AuthorizeFolder("/Admin", "RequireAdmin");
});
```

---

## 5. Forms, Postbacks & `ViewState` Refactoring (`webpages_forms.asp` / `aspnet_viewstate.asp`)

Legacy form handling suffers from three recurring failure modes:

1. **Classic ASP / Web Pages parameter pollution & missing CSRF:** Calling `Request["id"]` searches QueryString, Form, Cookies, and ServerVariables in order; `IsPost` blocks frequently omit `@AntiForgery.GetHtml()` and re-render directly on POST (so pressing F5 duplicates orders).
2. **WebForms `<form runat="server">` & `__VIEWSTATE`:** Serializes control trees into multi-hundred-KB hidden base64 fields on every postback, blocks nested HTML `<form>` tags, and couples business logic to `txtEmail.Text` / `btnSave_Click`.
3. **Mass Assignment (Over-Posting):** Binding an EF entity (`User` with `IsAdmin` or `Order` with `TotalCents`) directly to `[BindProperty]` lets attackers forge extra form fields to escalate privileges.

**Modern Target: Typed `PageModel` Input DTO + Tag Helpers + Anti-Forgery + PRG**

- Bind **only** a dedicated Input DTO (`CreateInvoiceInput`) via `[BindProperty]`, never a persistence entity, and never put `[BindProperty(SupportsGet = true)]` on mutating models.
- Use `<form method="post">`, `<label asp-for="Input.Email">`, `<input asp-for="Input.Email" />`, and `<span asp-validation-for="Input.Email">` (Razor Pages injects and validates the anti-forgery token automatically; in MVC add `[AutoValidateAntiforgeryToken]`).
- Always follow **Post-Redirect-Get (PRG)**: return `RedirectToPage("./Details", new { id })` after every successful mutation, using `TempData` only for a one-shot confirmation banner.

```csharp
public sealed class CreateInvoiceInput
{
    [Required, EmailAddress, StringLength(320)]
    public string CustomerEmail { get; set; } = string.Empty;

    [Range(1, 1_000_000)]
    public decimal Amount { get; set; }
}

public sealed class CreateModel(IInvoiceService invoiceService) : PageModel
{
    [BindProperty]
    public CreateInvoiceInput Input { get; set; } = new();

    public void OnGet() { }

    public async Task<IActionResult> OnPostAsync(CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid)
        {
            return Page();
        }

        var invoiceId = await invoiceService.CreateAsync(
            Input.CustomerEmail,
            Input.Amount,
            cancellationToken);

        TempData["FlashMessage"] = "Invoice created.";
        return RedirectToPage("./Details", new { id = invoiceId });
    }
}
```

---

## 6. Data Access, `WebGrid`, `Chart`, File & Email Helper Refactoring

W3Schools `webpages_database.asp`, `webpages_webgrid.asp`, `webpages_chart.asp`, `webpages_files.asp`, and `webpages_email.asp` teach helpers that become bottlenecks or security holes at production scale:

- **`ADODB.Connection` / `Database.Open("...")` -> Injected Async EF Core / Dapper:**
  - Eliminate all SQL string concatenation (`"SELECT * FROM Users WHERE Email = '" & email & "'"`) and inline `.cshtml` `db.Query(...)` dynamic rows.
  - Move queries into repository/query services returning typed `record` DTOs via EF Core (`.AsNoTracking()`, `.Select(...)`, `CancellationToken`) or Dapper (`new CommandDefinition(sql, new { email }, cancellationToken: ct)`).
- **`WebGrid` -> Database-Paged Semantic `<table>` + Allowlisted Sorting:**
  - Legacy `WebGrid` loads the entire query result into web server RAM before slicing a page. Push `ORDER BY` + `OFFSET/FETCH` (or keyset cursor) into SQL, and map sort parameters through a strict `switch` allowlist (never interpolate user `sort` strings into `ORDER BY`).
- **`Chart.Write()` -> JSON Endpoint + Client SVG/Canvas:**
  - Replace server-side GDI+ bitmap generation (`System.Drawing`, unsupported on Linux containers) with a typed JSON API endpoint rendered by an accessible client chart library.
- **`Server.MapPath` / `File.ReadAllText` -> Safe Streamed `IFormFile`:**
  - Never concatenate user input onto `Server.MapPath("~/App_Data/" + Request["file"])` (Path Traversal). Validate file size, MIME + magic bytes, generate a random `Guid` storage key outside `wwwroot/`, and verify canonical `Path.GetFullPath` stays inside the designated storage directory.
- **`WebMail.Send` / `CDOSYS` -> Async Outbox / Background Queue:**
  - Never block an HTTP thread on synchronous SMTP. Persist an email outbox record (or enqueue to `Channel<T>` / durable job runner) and deliver asynchronously with retries in a `BackgroundService`.

---

## 7. Authentication, `Session` & Legacy Hardening (`webpages_security.asp` / `asp_sessions.asp`)

**Refactoring Legacy `Session("UserId")` & `WebSecurity` (`SimpleMembership`):**

- **Stop using in-process IIS `Session` for authentication or large objects:** IIS `Session` locks concurrently per user (serializing AJAX calls), breaks horizontal load balancing without sticky sessions, and wipes active logins on app-pool recycle.
- **Target:** Use **ASP.NET Core Cookie Authentication** (Data-Protection-encrypted `HttpOnly; Secure; SameSite=Lax` cookies), **ASP.NET Core Identity** (upgrade legacy MD5/SHA1/SimpleMembership hashes transparently via a custom `IPasswordHasher<TUser>` returning `PasswordVerificationResult.SuccessRehashNeeded` on login), or **OIDC / OAuth 2.0**. Store durable shopping carts/drafts in PostgreSQL/SQL Server or Redis keyed by user/cart ID.

**Mandatory Hardening When Touching Live Classic ASP (Before Full Retirement):**

When you must patch an existing `.asp` file while migrating incrementally:

- Put `<% Option Explicit %>` at line 1 so typos cannot silently create empty `Variant` variables.
- Replace every `conn.Execute("... '" & val & "'")` with parameterized `ADODB.Command` + `CreateParameter`.
- Wrap every rendered value in `Server.HTMLEncode(...)` and close/release `rs.Close : Set rs = Nothing : conn.Close : Set conn = Nothing` deterministically.

```vb
<% Option Explicit %>
<%
Dim cmd, rs, userEmail
userEmail = Trim(Request.Form("email"))

Set cmd = Server.CreateObject("ADODB.Command")
Set cmd.ActiveConnection = conn
cmd.CommandText = "SELECT Id, DisplayName FROM Users WHERE Email = ?"
cmd.CommandType = 1
cmd.Parameters.Append cmd.CreateParameter("@email", 200, 1, 320, userEmail)

Set rs = cmd.Execute()
If Not rs.EOF Then
    Response.Write Server.HTMLEncode(rs("DisplayName"))
End If
rs.Close : Set rs = Nothing : Set cmd = Nothing
%>
```

---

## 8. Incremental Legacy Refactoring Strategy: YARP Strangler-Fig & `System.Web` Adapters

Never freeze a live Classic ASP, WebForms, Web Pages, or MVC 5 business application for a risky 12-month big-bang rewrite. Refactor incrementally in 6 verified phases:

1. **Inventory & Characterization Tests:** Catalog every active URL (`.asp`, `.aspx`, `.cshtml`, MVC route), shared layout (`#include`, `.Master`, `_Layout.cshtml`), `Session` key, auth cookie, and DB table. Lock current HTTP status codes, redirects, and key DOM outputs with automated HTTP / Playwright characterization tests before changing code.
2. **Front Legacy IIS with an ASP.NET Core YARP Reverse Proxy:** Deploy a new ASP.NET Core 8/9+ host running **`Yarp.ReverseProxy`** in front of the legacy IIS site. Route `/{**catch-all}` to the legacy backend first so 100% of production traffic flows unchanged with zero URL breakage.
3. **Unify the Visual `_Layout.cshtml` Shell & Share Auth/Session:** Rebuild the shared layout shell (`Pages/Shared/_Layout.cshtml` + `<partial>` + `ViewComponent`s) in ASP.NET Core so migrated and legacy pages look identical. For .NET Framework WebForms/MVC 5, bridge authentication and explicit session keys via **`Microsoft.AspNetCore.SystemWebAdapters`**. For Classic ASP, share a signed auth cookie or Redis/SQL session bridge keyed by a secure opaque token.
4. **Extract Shared Domain & Data Access Libraries First:** Move inline SQL (`ADODB`, `Database.Open`, WebForms code-behind `SqlCommand`) and business rules into clean C# Domain + Infrastructure libraries (EF Core / Dapper) covered by fast xUnit tests—completely decoupled from `HttpContext`, `Page`, and `Session`.
5. **Migrate Vertical Route Slices Leaf-to-Root:** Implement one route slice at a time in ASP.NET Core Razor Pages / MVC / Minimal APIs (start with low-risk read pages, then high-churn forms, finishing with complex legacy workflows). Because ASP.NET Core matches local endpoints before YARP's catch-all fallback, each merged PR immediately takes over its route cleanly.
6. **Decommission Legacy Runtime:** Delete migrated `.asp` / `.aspx` / legacy `.cshtml` files as each slice stabilizes, remove `SystemWebAdapters` / session shims, and retire the legacy IIS app pool once fallback traffic reaches zero.

```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorPages();
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

var app = builder.Build();

app.UseHttpsRedirection();
app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapRazorPages();
app.MapReverseProxy();

app.Run();
```
