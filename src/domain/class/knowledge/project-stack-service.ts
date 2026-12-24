import type { KnowledgeCategory } from "../../model/knowledge.js";

const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript-best-practices",
  typescript: "typescript-best-practices",
  html: "html-best-practices",
  html5: "html-best-practices",
  howto: "ui-components-and-howto-recipes",
  "how-to": "ui-components-and-howto-recipes",
  "ui-components": "ui-components-and-howto-recipes",
  css: "css-styling-best-practices",
  css3: "css-styling-best-practices",
  sass: "css-styling-best-practices",
  scss: "css-styling-best-practices",
  tailwind: "css-styling-best-practices",
  tailwindcss: "css-styling-best-practices",
  js: "javascript-best-practices",
  javascript: "javascript-best-practices",
  es6: "javascript-best-practices",
  nodejs: "javascript-best-practices",
  node: "javascript-best-practices",
  jquery: "javascript-best-practices",
  c: "c-cpp-best-practices",
  cpp: "c-cpp-best-practices",
  "c++": "c-cpp-best-practices",
  cs: "csharp-dotnet-best-practices",
  csharp: "csharp-dotnet-best-practices",
  "c#": "csharp-dotnet-best-practices",
  dotnet: "csharp-dotnet-best-practices",
  php: "php-best-practices",
  kt: "kotlin-best-practices",
  kotlin: "kotlin-best-practices",
  sh: "bash-shell-best-practices",
  bash: "bash-shell-best-practices",
  shell: "bash-shell-best-practices",
  zsh: "bash-shell-best-practices",
  java: "java-best-practices",
  py: "python-best-practices",
  python: "python-best-practices",
  go: "go-best-practices",
  golang: "go-best-practices",
  rs: "rust-best-practices",
  rust: "rust-best-practices",
};

const FRAMEWORK_ALIASES: Readonly<Record<string, string>> = {
  vue: "vue-best-practices",
  vue3: "vue-best-practices",
  nuxt: "vue-best-practices",
  vuejs: "vue-best-practices",
  pinia: "vue-best-practices",
  angular: "angular-best-practices",
  angularjs: "angular-best-practices",
  ng: "angular-best-practices",
  react: "react-nextjs-best-practices",
  next: "react-nextjs-best-practices",
  nextjs: "react-nextjs-best-practices",
  "react-nextjs": "react-nextjs-best-practices",
  bootstrap: "bootstrap-best-practices",
  bootstrap5: "bootstrap-best-practices",
  bootstrap4: "bootstrap-best-practices",
  bootstrap3: "bootstrap-best-practices",
  bs5: "bootstrap-best-practices",
  bs4: "bootstrap-best-practices",
  bs3: "bootstrap-best-practices",
  twbs: "bootstrap-best-practices",
  asp: "asp-aspnet-best-practices",
  "classic-asp": "asp-aspnet-best-practices",
  vbscript: "asp-aspnet-best-practices",
  aspnet: "asp-aspnet-best-practices",
  "asp.net": "asp-aspnet-best-practices",
  aspnetcore: "asp-aspnet-best-practices",
  "aspnet-core": "asp-aspnet-best-practices",
  razor: "asp-aspnet-best-practices",
  "razor-pages": "asp-aspnet-best-practices",
  webpages: "asp-aspnet-best-practices",
  "web-pages": "asp-aspnet-best-practices",
  webforms: "asp-aspnet-best-practices",
  "web-forms": "asp-aspnet-best-practices",
  blazor: "asp-aspnet-best-practices",
  netfx: "dotnet-framework-best-practices",
  netframework: "dotnet-framework-best-practices",
  "net-framework": "dotnet-framework-best-practices",
  "dotnet-framework": "dotnet-framework-best-practices",
  ".net-framework": "dotnet-framework-best-practices",
  net48: "dotnet-framework-best-practices",
  net472: "dotnet-framework-best-practices",
  wcf: "dotnet-framework-best-practices",
  ef6: "dotnet-framework-best-practices",
  winforms: "dotnet-framework-best-practices",
  wpf: "dotnet-framework-best-practices",
  nest: "nestjs-best-practices",
  nestjs: "nestjs-best-practices",
  hono: "express-hono-best-practices",
  express: "express-hono-best-practices",
  "express-hono": "express-hono-best-practices",
  spring: "spring-boot-best-practices",
  "spring-boot": "spring-boot-best-practices",
  fastapi: "fastapi-best-practices",
  django: "django-best-practices",
  drf: "django-best-practices",
  gin: "go-http-frameworks-best-practices",
  echo: "go-http-frameworks-best-practices",
  fiber: "go-http-frameworks-best-practices",
  "net-http": "go-http-frameworks-best-practices",
  "go-http": "go-http-frameworks-best-practices",
};

const FRONTEND_FRAMEWORK_SLUGS: ReadonlySet<string> = new Set([
  "vue-best-practices",
  "angular-best-practices",
  "react-nextjs-best-practices",
  "bootstrap-best-practices",
  "asp-aspnet-best-practices",
]);

const WEB_COMPANION_LANGUAGE_SLUGS: ReadonlySet<string> = new Set([
  "html-best-practices",
  "css-styling-best-practices",
  "javascript-best-practices",
  "ui-components-and-howto-recipes",
]);

const hasFrontendFramework = (activeFrameworkSlugs: ReadonlySet<string>): boolean => {
  for (const slug of FRONTEND_FRAMEWORK_SLUGS) {
    if (activeFrameworkSlugs.has(slug)) {
      return true;
    }
  }
  return false;
};

class ProjectStackService {
  public normalizeLanguageSlug(rawInput: string): string {
    const normalized = rawInput.trim().toLowerCase();
    const mapped = LANGUAGE_ALIASES[normalized];
    if (mapped !== undefined) {
      return mapped;
    }
    return normalized.endsWith("-best-practices") ? normalized : `${normalized}-best-practices`;
  }

  public normalizeFrameworkSlug(rawInput: string): string {
    const normalized = rawInput.trim().toLowerCase();
    const mapped = FRAMEWORK_ALIASES[normalized];
    if (mapped !== undefined) {
      return mapped;
    }
    return normalized.endsWith("-best-practices") ? normalized : `${normalized}-best-practices`;
  }

  public isEntryCompatibleWithStack(
    entry: { readonly slug: string; readonly category: KnowledgeCategory },
    activeLanguageSlugs: ReadonlySet<string>,
    activeFrameworkSlugs: ReadonlySet<string>,
  ): boolean {
    if (entry.category === "language" && activeLanguageSlugs.size > 0) {
      const isWebCompanion =
        WEB_COMPANION_LANGUAGE_SLUGS.has(entry.slug) &&
        (hasFrontendFramework(activeFrameworkSlugs) ||
          activeLanguageSlugs.has("html-best-practices"));
      if (isWebCompanion) {
        return true;
      }
      return activeLanguageSlugs.has(entry.slug);
    }
    if (entry.category === "framework" && activeFrameworkSlugs.size > 0) {
      return activeFrameworkSlugs.has(entry.slug);
    }
    return true;
  }
}

export const projectStackService = new ProjectStackService();
