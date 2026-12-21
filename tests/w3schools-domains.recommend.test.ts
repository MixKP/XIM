import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { GetKnowledgeTool } from "../src/mcp/class/tools/get-knowledge-tool.js";
import { RecommendPatternTool } from "../src/mcp/class/tools/recommend-pattern-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const BUILT_IN_KNOWLEDGE_DIR = path.join(PACKAGE_ROOT, "knowledge");

void describe("W3Schools full-domain playbooks (CSS, JS, DB, C/C++, C#, PHP, Kotlin, Django, Data/AI, Bash, Cloud/XML)", () => {
  void it("recommends CSS/Sass/Tailwind/Bootstrap, JavaScript/DOM/Node/jQuery, and SQL/PostgreSQL/MySQL/MongoDB rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const cssResponse = await tool.execute({
      taskOrSmell:
        "deeply nested Sass @import !important specificity war layout thrashing animation without prefers-reduced-motion",
      language: "css",
    });
    assert.match(cssResponse.content[0]?.text ?? "", /\[CSS & Styling Idiom\]/);

    const jsResponse = await tool.execute({
      taskOrSmell:
        "legacy XMLHttpRequest AJAX innerHTML XSS missing AbortController Node.js stream backpressure jQuery migration",
      language: "javascript",
    });
    assert.match(jsResponse.content[0]?.text ?? "", /\[JavaScript Idiom\]/);

    const dbResponse = await tool.execute({
      taskOrSmell:
        "string-concatenated SQL injection slow OFFSET 100000 pagination missing composite B-Tree index MongoDB unbounded embedded array",
    });
    assert.match(dbResponse.content[0]?.text ?? "", /\[Database & Query Idiom\]/);

    const dbSections = await getTool.execute({
      slug: "sql",
      sections: ["Keyset", "MongoDB"],
    });
    assert.equal(dbSections.isError, undefined);
    assert.match(dbSections.content[0]?.text ?? "", /SKIP LOCKED|cursor|keyset/i);
    assert.match(dbSections.content[0]?.text ?? "", /MongoDB/);
  });

  void it("recommends C/C++, C#/.NET, PHP, Kotlin, and Django rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const cppResponse = await tool.execute({
      taskOrSmell:
        "naked new delete memory leak strcpy buffer overflow std::unique_ptr ASan UBSan CMake",
      language: "cpp",
    });
    assert.match(cppResponse.content[0]?.text ?? "", /\[C \/ C\+\+ Idiom\]/);

    const csharpResponse = await tool.execute({
      taskOrSmell:
        "blocking .Result .Wait() sync-over-async deadlock new HttpClient socket exhaustion EF Core AsNoTracking captive scoped dependency",
      language: "csharp",
    });
    assert.match(csharpResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const phpResponse = await tool.execute({
      taskOrSmell:
        "missing declare strict_types PDO emulated prepares SQL injection md5 password htmlspecialchars XSS superglobal $_POST",
      language: "php",
    });
    assert.match(phpResponse.content[0]?.text ?? "", /\[PHP Idiom\]/);

    const kotlinResponse = await tool.execute({
      taskOrSmell:
        "Kotlin !! non-null assertion GlobalScope coroutine leak swallowing CancellationException sealed interface when",
      language: "kotlin",
    });
    assert.match(kotlinResponse.content[0]?.text ?? "", /\[Kotlin Idiom\]/);

    const djangoResponse = await tool.execute({
      taskOrSmell:
        "Django ORM N+1 query inside template loop missing select_related prefetch_related DEBUG True settings AUTH_USER_MODEL",
      language: "python",
      framework: "django",
    });
    assert.match(djangoResponse.content[0]?.text ?? "", /\[Django Idiom\]/);

    const djangoSections = await getTool.execute({
      slug: "django",
      sections: ["select_related", "Migrations"],
    });
    assert.equal(djangoSections.isError, undefined);
    assert.match(djangoSections.content[0]?.text ?? "", /prefetch_related/);
    assert.match(djangoSections.content[0]?.text ?? "", /RunPython/);
  });

  void it("recommends Data Science/R/AI/GenAI, Bash/Shell, and AWS Cloud/XML/JSON rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const dataAiResponse = await tool.execute({
      taskOrSmell:
        "Pandas iterrows loop data leakage scaling before train test split untrusted pickle LLM prompt injection RAG",
    });
    assert.match(dataAiResponse.content[0]?.text ?? "", /\[Data Science & AI Idiom\]/);

    const bashResponse = await tool.execute({
      taskOrSmell:
        "unquoted bash variable word splitting missing set -euo pipefail parsing ls output ShellCheck trap EXIT",
      language: "bash",
    });
    assert.match(bashResponse.content[0]?.text ?? "", /\[Bash \/ Shell Idiom\]/);

    const cloudXmlResponse = await tool.execute({
      taskOrSmell:
        "hardcoded AWS IAM AKIA wildcard policy XML External Entity XXE billion laughs XPath injection huge DOM memory",
    });
    assert.match(cloudXmlResponse.content[0]?.text ?? "", /\[Cloud & Data Format Idiom\]/);

    const cloudSections = await getTool.execute({
      slug: "xml",
      sections: ["XXE", "IAM"],
    });
    assert.equal(cloudSections.isError, undefined);
    assert.match(cloudSections.content[0]?.text ?? "", /disallow-doctype-decl|XXE/);
    assert.match(cloudSections.content[0]?.text ?? "", /IAM/);
  });

  void it("recommends W3Schools How-To UI component recipes across navbars, tabs/accordions, modals/toasts, carousels, multi-step forms/clipboard, filter/sortable tables, skeletons, and scrollspy/dark-mode", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const navResponse = await tool.execute({
      taskOrSmell:
        "hover-only dropdown menu inaccessible to keyboard off-canvas sidebar drawer sticky navbar scroll listener breadcrumb",
      language: "howto",
    });
    assert.match(navResponse.content[0]?.text ?? "", /\[UI Component Idiom\]/);

    const tabsAccordionResponse = await tool.execute({
      taskOrSmell:
        "roving tabindex tabs keyboard arrow keys native details summary accordion collapsible tree view",
      language: "howto",
    });
    assert.match(
      tabsAccordionResponse.content[0]?.text ?? "",
      /WAI-ARIA Roving-Tabindex Tabs, Native Accordions \(<details>\) & Tree Views \[UI Component Idiom\]/,
    );

    const modalToastResponse = await tool.execute({
      taskOrSmell:
        "div modal without focus trap Esc close popover tooltip toast snackbar stealing keyboard focus",
      framework: "vue",
    });
    assert.match(modalToastResponse.content[0]?.text ?? "", /\[UI Component Idiom\]/);

    const carouselSliderResponse = await tool.execute({
      taskOrSmell:
        "auto-advancing carousel slideshow without pause button lightbox gallery image comparison range slider",
      language: "howto",
    });
    assert.match(
      carouselSliderResponse.content[0]?.text ?? "",
      /Scroll-Snap Carousels \/ Slideshows, Lightbox Galleries & Range Comparison Sliders \[UI Component Idiom\]/,
    );

    const formClipboardResponse = await tool.execute({
      taskOrSmell:
        "multi-step form wizard password visibility toggle switch deprecated document.execCommand copy clipboard",
      language: "howto",
    });
    assert.match(
      formClipboardResponse.content[0]?.text ?? "",
      /Multi-Step Form Wizards, Password Visibility Toggle, Switch Controls & Clipboard API \[UI Component Idiom\]/,
    );

    const filterSortTableResponse = await tool.execute({
      taskOrSmell:
        "live search filter list autocomplete combobox sortable table DOM tr bubble swap aria-sort",
      language: "howto",
    });
    assert.match(
      filterSortTableResponse.content[0]?.text ?? "",
      /Debounced Filter Lists, Autocomplete Comboboxes & Sortable Responsive Tables \[UI Component Idiom\]/,
    );

    const loadingSkeletonResponse = await tool.execute({
      taskOrSmell:
        "double-submit loading button layout shift skeleton shimmer spinner determinate progress bar star rating",
      language: "howto",
    });
    assert.match(
      loadingSkeletonResponse.content[0]?.text ?? "",
      /Double-Submit-Safe Loading Buttons, CLS-Free Skeletons & Accessible Progress Bars \[UI Component Idiom\]/,
    );

    const scrollspyThemeResponse = await tool.execute({
      taskOrSmell:
        "window scroll getBoundingClientRect scrollspy thrashing scroll-to-top timeline dark mode flash FOUC",
      language: "howto",
    });
    assert.match(
      scrollspyThemeResponse.content[0]?.text ?? "",
      /IntersectionObserver Scrollspy, Smooth Scroll-to-Top, Timelines & Flash-Free Theme Toggle \[UI Component Idiom\]/,
    );

    const sectionResponse = await getTool.execute({
      slug: "howto",
      sections: ["Multi-Step", "Scrollspy"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /clipboard\.writeText/);
    assert.match(sectionText, /IntersectionObserver/);
  });

  void it("recommends Bootstrap 5, 4 & 3 version firewall, grid/RTL utilities, floating forms, vanilla JS instances, dark-mode theming, and legacy BS3/BS4 migration rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const firewallResponse = await tool.execute({
      taskOrSmell:
        "mixing Bootstrap 3 col-xs panel btn-default or Bootstrap 4 ml-auto data-toggle sr-only into Bootstrap 5",
      framework: "bootstrap5",
    });
    assert.match(
      firewallResponse.content[0]?.text ?? "",
      /Bootstrap 3 vs 4 vs 5 Version Firewall & Class\/Attribute Translation \[Bootstrap Idiom\]/,
    );

    const gridRtlResponse = await tool.execute({
      taskOrSmell:
        "Bootstrap 5 grid col-xxl row-cols gutter g-3 ms-auto me-2 text-end text-bg-primary",
      framework: "bootstrap",
    });
    assert.match(gridRtlResponse.content[0]?.text ?? "", /\[Bootstrap Idiom\]/);

    const formsJsResponse = await tool.execute({
      taskOrSmell:
        "Bootstrap 5 form-floating label order form-select form-switch data-bs-toggle getOrCreateInstance dispose without jQuery",
      framework: "bootstrap5",
    });
    assert.match(formsJsResponse.content[0]?.text ?? "", /\[Bootstrap Idiom\]/);

    const themeLegacyResponse = await tool.execute({
      taskOrSmell:
        "Bootstrap 5.3 data-bs-theme dark --bs- CSS variables legacy Bootstrap 3 Bootstrap 4 jQuery Popper upgrade migration",
      framework: "bootstrap4",
    });
    assert.match(themeLegacyResponse.content[0]?.text ?? "", /\[Bootstrap Idiom\]/);

    const sectionResponse = await getTool.execute({
      slug: "bootstrap5",
      sections: ["Version Firewall", "Forms"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /data-bs-toggle/);
    assert.match(sectionText, /form-floating/);
  });

  void it("recommends dedicated PostgreSQL 16/17+ identity/types, ON CONFLICT RETURNING, ILIKE pg_trgm/DISTINCT ON, FILTER aggregates, LATERAL/NOT EXISTS, GIN/GiST/BRIN indexes, NOT VALID DDL, and RLS/PgBouncer rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const typesDmlResponse = await tool.execute({
      taskOrSmell:
        "PostgreSQL SERIAL float money TIMESTAMP WITHOUT TIME ZONE manual check-then-insert race without ON CONFLICT RETURNING",
    });
    assert.match(typesDmlResponse.content[0]?.text ?? "", /\[PostgreSQL Idiom\]/);

    const queryFilterResponse = await tool.execute({
      taskOrSmell:
        "PostgreSQL BETWEEN timestamp boundary bug slow ILIKE leading wildcard pg_trgm DISTINCT ON FILTER WHERE NULLIF",
    });
    assert.match(queryFilterResponse.content[0]?.text ?? "", /\[PostgreSQL Idiom\]/);

    const joinIndexResponse = await tool.execute({
      taskOrSmell:
        "PostgreSQL NOT IN nullable subquery bug LATERAL top-N JSONB GIN index GiST EXCLUDE overlap BRIN append-only",
    });
    assert.match(joinIndexResponse.content[0]?.text ?? "", /\[PostgreSQL Idiom\]/);

    const ddlOpsResponse = await tool.execute({
      taskOrSmell:
        "PostgreSQL ALTER TABLE ADD CONSTRAINT ACCESS EXCLUSIVE lock outage without lock_timeout CONCURRENTLY NOT VALID MVCC autovacuum PgBouncer RLS",
    });
    assert.match(ddlOpsResponse.content[0]?.text ?? "", /\[PostgreSQL Idiom\]/);

    const sectionResponse = await getTool.execute({
      slug: "psql",
      sections: ["IDENTITY", "Index Families"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /GENERATED ALWAYS AS IDENTITY/);
    assert.match(sectionText, /GIN/);
    assert.match(sectionText, /BRIN/);
  });

  void it("recommends ASP.NET Core Razor Pages & legacy Classic ASP / WebForms / Web Pages / MVC 5 layout, security, data, and Strangler-Fig refactoring rules", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const eraFirewallResponse = await tool.execute({
      taskOrSmell:
        "Classic ASP VBScript WebForms ViewState ASP.NET Web Pages Razor MVC 5 vs ASP.NET Core syntax mixing",
      framework: "aspnet",
    });
    assert.match(eraFirewallResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const layoutResponse = await tool.execute({
      taskOrSmell:
        "_Layout.cshtml _PageStart.cshtml RenderBody RenderPage RenderSection ChildAction ViewComponent partial Tag Helper",
      framework: "razor",
    });
    assert.match(layoutResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const xssViewResponse = await tool.execute({
      taskOrSmell:
        "inline SQL inside cshtml view Classic ASP Server.HTMLEncode Html.Raw XSS script data island",
      framework: "webpages",
    });
    assert.match(xssViewResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const startupConfigResponse = await tool.execute({
      taskOrSmell:
        "Global.asa Global.asax _AppStart App_Code App_Data Web.config appSettings IOptions Program.cs",
      framework: "aspnet",
    });
    assert.match(startupConfigResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const formsPostbackResponse = await tool.execute({
      taskOrSmell:
        "WebForms ViewState postback untyped Request.Form over-posting PageModel BindProperty AntiForgery Post-Redirect-Get",
      framework: "webforms",
    });
    assert.match(formsPostbackResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const dataHelpersResponse = await tool.execute({
      taskOrSmell:
        "Classic ASP ADODB string concatenation Database.Open WebGrid memory paging WebMail blocking SMTP",
      framework: "asp",
    });
    assert.match(dataHelpersResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const authSessionResponse = await tool.execute({
      taskOrSmell:
        "IIS in-process Session UserId SimpleMembership WebSecurity Cookie authentication claims Option Explicit",
      framework: "classic-asp",
    });
    assert.match(authSessionResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const stranglerResponse = await tool.execute({
      taskOrSmell:
        "big-bang rewrite legacy Classic ASP WebForms MVC 5 YARP ReverseProxy SystemWebAdapters incremental migration",
      framework: "aspnetcore",
    });
    assert.match(stranglerResponse.content[0]?.text ?? "", /\[ASP \/ ASP\.NET Idiom\]/);

    const sectionResponse = await getTool.execute({
      slug: "razor",
      sections: ["Layout Architecture", "Strangler-Fig"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /RenderBody/);
    assert.match(sectionText, /ViewComponent/);
    assert.match(sectionText, /YARP/);
  });

  void it("recommends .NET Framework 4.x maintenance & .NET 8/9+ modernization rules across SDK-style/netstandard2.0, ConfigureAwait, ServicePointManager, Microsoft.Extensions, EF6/EDMX, WCF/CoreWCF/gRPC, ServiceBase, and BinaryFormatter removal", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const sdkMultiTargetResponse = await tool.execute({
      taskOrSmell:
        "legacy non-SDK ToolsVersion csproj packages.config bindingRedirect convert to PackageReference netstandard2.0 multi-targeting",
      framework: "netfx",
    });
    assert.match(sdkMultiTargetResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const syncContextResponse = await tool.execute({
      taskOrSmell:
        "AspNetSynchronizationContext WPF DispatcherSynchronizationContext deadlock calling .Result without ConfigureAwait(false)",
      framework: "net48",
    });
    assert.match(syncContextResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const networkingResponse = await tool.execute({
      taskOrSmell:
        "HttpClient socket exhaustion static HttpClient stale DNS ServicePointManager ConnectionLeaseTimeout TLS 1.2 on .NET Framework",
      framework: "dotnet-framework",
    });
    assert.match(networkingResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const extensionsResponse = await tool.execute({
      taskOrSmell:
        "ConfigurationManager AppSettings Unity Ninject Autofac service locator System.Runtime.Caching MemoryCache Microsoft.Extensions",
      framework: "netfx",
    });
    assert.match(extensionsResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const ef6Response = await tool.execute({
      taskOrSmell:
        "Entity Framework 6 edmx ObjectContext EntitySQL System.Data.SqlClient DataTable porting to EF Core Scaffold-DbContext",
      framework: "ef6",
    });
    assert.match(ef6Response.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const wcfResponse = await tool.execute({
      taskOrSmell:
        "legacy WCF ServiceHost svc ASMX .NET Remoting migration to CoreWCF or ASP.NET Core gRPC",
      framework: "wcf",
    });
    assert.match(wcfResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const windowsServiceResponse = await tool.execute({
      taskOrSmell:
        "Windows Service ServiceBase OnStart OnStop Timer migration to BackgroundService UseWindowsService Windows Compatibility Pack System.Drawing",
      framework: "net48",
    });
    assert.match(windowsServiceResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const removedFeaturesResponse = await tool.execute({
      taskOrSmell:
        "BinaryFormatter SYSLIB0011 deserialization RCE AppDomain CreateDomain Code Access Security CAS GAC bindingRedirect",
      framework: "netfx",
    });
    assert.match(removedFeaturesResponse.content[0]?.text ?? "", /\[\.NET Framework Idiom\]/);

    const sectionResponse = await getTool.execute({
      slug: "netfx",
      sections: ["SDK-Style", "Entity Framework 6", "Official Reference Sources"],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /netstandard2\.0/);
    assert.match(sectionText, /Scaffold-DbContext/);
    assert.match(sectionText, /learn\.microsoft\.com/);
  });

  void it("recommends complete W3Schools C# syllabus rules across types/decimal/TryParse/Ordinal strings, arrays/switch/collections, methods/overloading, OOP/sealed/enums, and exceptions/System.IO files", async () => {
    const repository = new MarkdownKnowledgeRepository([BUILT_IN_KNOWLEDGE_DIR]);
    const tool = new RecommendPatternTool(repository);
    const getTool = new GetKnowledgeTool(repository);

    const basicsResponse = await tool.execute({
      taskOrSmell:
        "C# double floating point money bug int.Parse Console.ReadLine crash const vs static readonly StringComparison.Ordinal Turkish I",
      language: "csharp",
    });
    assert.match(basicsResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const arraysSwitchResponse = await tool.execute({
      taskOrSmell:
        "C# switch fall-through multidimensional array jagged array collection expression Dictionary ContainsKey double lookup TryGetValue",
      language: "cs",
    });
    assert.match(arraysSwitchResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const methodsResponse = await tool.execute({
      taskOrSmell:
        "C# optional default parameter binary versioning vs method overloading named arguments ThrowIfNull params ReadOnlySpan TryParse",
      language: "csharp",
    });
    assert.match(methodsResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const oopResponse = await tool.execute({
      taskOrSmell:
        "C# sealed class primary constructor required init properties virtual override hiding with new Enum.IsDefined cast 999",
      language: "csharp",
    });
    assert.match(oopResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const exceptionsIoResponse = await tool.execute({
      taskOrSmell:
        "C# throw ex resetting stack trace vs throw; File.ReadAllText large file ReadLinesAsync Path.GetFullPath path traversal new HttpClient",
      language: "csharp",
    });
    assert.match(exceptionsIoResponse.content[0]?.text ?? "", /\[C# \/ \.NET Idiom\]/);

    const sectionResponse = await getTool.execute({
      slug: "cs",
      sections: [
        "Types, Strings",
        "Methods, Parameters",
        "OOP Pillars",
        "Exceptions, Disposal & System.IO",
      ],
    });
    assert.equal(sectionResponse.isError, undefined);
    const sectionText = sectionResponse.content[0]?.text ?? "";
    assert.match(sectionText, /CultureInfo\.InvariantCulture/);
    assert.match(sectionText, /StringComparison\.Ordinal/);
    assert.match(sectionText, /ThrowIfNull/);
    assert.match(sectionText, /Enum\.IsDefined/);
    assert.match(sectionText, /ReadLinesAsync/);
  });
});
