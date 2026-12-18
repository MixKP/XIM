import type { KnowledgeCategory } from "./knowledge.model.js";

const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript-best-practices",
  typescript: "typescript-best-practices",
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
  angular: "angular-best-practices",
  react: "react-nextjs-best-practices",
  next: "react-nextjs-best-practices",
  nextjs: "react-nextjs-best-practices",
  "react-nextjs": "react-nextjs-best-practices",
  nest: "nestjs-best-practices",
  nestjs: "nestjs-best-practices",
  hono: "express-hono-best-practices",
  express: "express-hono-best-practices",
  "express-hono": "express-hono-best-practices",
  spring: "spring-boot-best-practices",
  "spring-boot": "spring-boot-best-practices",
  fastapi: "fastapi-best-practices",
  gin: "go-http-frameworks-best-practices",
  echo: "go-http-frameworks-best-practices",
  fiber: "go-http-frameworks-best-practices",
  "net-http": "go-http-frameworks-best-practices",
  "go-http": "go-http-frameworks-best-practices",
};

export interface DetectedStack {
  readonly workspacePath: string;
  readonly languageSlugs: readonly string[];
  readonly frameworkSlugs: readonly string[];
  readonly signals: readonly string[];
}

export interface ProjectStackDetector {
  detect(workspacePath: string): Promise<DetectedStack>;
}

export class ProjectStackService {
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
      return activeLanguageSlugs.has(entry.slug);
    }
    if (entry.category === "framework" && activeFrameworkSlugs.size > 0) {
      return activeFrameworkSlugs.has(entry.slug);
    }
    return true;
  }
}

export const projectStackService = new ProjectStackService();

export const normalizeLanguageSlug = (rawInput: string): string =>
  projectStackService.normalizeLanguageSlug(rawInput);

export const normalizeFrameworkSlug = (rawInput: string): string =>
  projectStackService.normalizeFrameworkSlug(rawInput);

export const isEntryCompatibleWithStack = (
  entry: { readonly slug: string; readonly category: KnowledgeCategory },
  activeLanguageSlugs: ReadonlySet<string>,
  activeFrameworkSlugs: ReadonlySet<string>,
): boolean =>
  projectStackService.isEntryCompatibleWithStack(entry, activeLanguageSlugs, activeFrameworkSlugs);
