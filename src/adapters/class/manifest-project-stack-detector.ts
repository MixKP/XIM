import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { DetectedStack } from "../../domain/model/project-stack.js";
import type { ProjectStackDetector } from "../../domain/interface/project-stack-detector.js";
import { filesystemPathService } from "./filesystem-path-service.js";

const IGNORED_DIRECTORY_NAMES: ReadonlySet<string> = new Set([
  ".git",
  ".next",
  ".nuxt",
  ".turbo",
  ".venv",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "target",
  "venv",
]);

const WORKSPACE_CONTAINER_DIRS: ReadonlySet<string> = new Set([
  "apps",
  "crates",
  "libs",
  "modules",
  "packages",
  "services",
]);

const ROOT_MANIFEST_FILES: readonly string[] = [
  "package.json",
  "tsconfig.json",
  "jsconfig.json",
  "index.html",
  "pnpm-workspace.yaml",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "pyproject.toml",
  "requirements.txt",
  "Pipfile",
  "setup.py",
  "uv.lock",
  "go.mod",
  "go.work",
  "Cargo.toml",
  "composer.json",
  "CMakeLists.txt",
  "meson.build",
  "Directory.Build.props",
];

const MAX_ANCESTOR_WALK_DEPTH = 6;

const PACKAGE_DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
] as const;

const JAVA_MANIFEST_FILES = ["pom.xml", "build.gradle", "build.gradle.kts"] as const;

const HTML_ENTRY_FILES = ["index.html", "public/index.html", "src/index.html"] as const;

const C_CPP_MANIFEST_FILES = ["CMakeLists.txt", "meson.build"] as const;

const PYTHON_MANIFEST_FILES = [
  "pyproject.toml",
  "requirements.txt",
  "Pipfile",
  "setup.py",
  "uv.lock",
] as const;

const GO_HTTP_FRAMEWORK_MARKERS = [
  "gin-gonic/gin",
  "labstack/echo",
  "gofiber/fiber",
  "go-chi/chi",
] as const;

const DOTNET_PROJECT_EXTENSIONS = [".csproj", ".vbproj", ".fsproj", ".sln", ".slnx"] as const;

const DOTNET_BUILD_PROJECT_EXTENSIONS = [".csproj", ".vbproj", ".fsproj"] as const;

const ASP_LEGACY_MARKER_FILE_SET: ReadonlySet<string> = new Set([
  "web.config",
  "global.asax",
  "global.asa",
  "_pagestart.cshtml",
  "_pagestart.vbhtml",
  "_appstart.cshtml",
  "_appstart.vbhtml",
  "_viewstart.cshtml",
]);

const ASP_DOTNET_PROJECT_MARKERS = [
  "Microsoft.NET.Sdk.Web",
  "Microsoft.NET.Sdk.Razor",
  "Microsoft.NET.Sdk.BlazorWebAssembly",
  "Microsoft.AspNetCore",
  "Microsoft.AspNet.",
  "System.Web",
] as const;

const appendUniqueDir = (orderedDirs: string[], seen: Set<string>, dirPath: string): void => {
  const resolved = path.resolve(dirPath);
  if (!seen.has(resolved)) {
    seen.add(resolved);
    orderedDirs.push(resolved);
  }
};

const collectDependencyNames = (pkgJson: Record<string, unknown>): ReadonlySet<string> => {
  const names = new Set<string>();

  for (const sectionName of PACKAGE_DEPENDENCY_SECTIONS) {
    const section = pkgJson[sectionName];
    if (filesystemPathService.isPlainRecord(section)) {
      for (const packageName of Object.keys(section)) {
        names.add(packageName);
      }
    }
  }
  return names;
};

const listChildDirectories = async (parentDir: string): Promise<readonly string[]> => {
  let entries: Dirent[];
  try {
    entries = await readdir(parentDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const dirs: string[] = [];
  for (const entry of entries) {
    if (entry.isDirectory() && !IGNORED_DIRECTORY_NAMES.has(entry.name)) {
      dirs.push(path.join(parentDir, entry.name));
    }
  }
  return dirs.sort((left, right) => left.localeCompare(right));
};

const readDirectoryFileNames = async (dirPath: string): Promise<readonly string[]> => {
  let entries: Dirent[];
  try {
    entries = await readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
};

const findDotNetProjectFile = async (dirPath: string): Promise<string | null> => {
  if (await filesystemPathService.pathExists(path.join(dirPath, "Directory.Build.props"))) {
    return "Directory.Build.props";
  }
  const fileNames = await readDirectoryFileNames(dirPath);
  const matched = fileNames.find((name) =>
    DOTNET_PROJECT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
  );
  return matched ?? null;
};

const findAspMarkerFile = async (dirPath: string): Promise<string | null> => {
  const fileNames = await readDirectoryFileNames(dirPath);
  const matched = fileNames.find((name) => ASP_LEGACY_MARKER_FILE_SET.has(name.toLowerCase()));
  return matched ?? null;
};

const hasAspDotNetProjectReference = async (
  dirPath: string,
  fileNames: readonly string[],
): Promise<boolean> => {
  const buildFiles = fileNames.filter((name) =>
    DOTNET_BUILD_PROJECT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
  );
  for (const fileName of buildFiles) {
    const content = await filesystemPathService.readTextFileIfPresent(path.join(dirPath, fileName));
    if (content !== null && ASP_DOTNET_PROJECT_MARKERS.some((marker) => content.includes(marker))) {
      return true;
    }
  }
  return false;
};

const hasAnyManifest = async (dirPath: string): Promise<boolean> => {
  for (const fileName of ROOT_MANIFEST_FILES) {
    if (await filesystemPathService.pathExists(path.join(dirPath, fileName))) {
      return true;
    }
  }
  if ((await findDotNetProjectFile(dirPath)) !== null) {
    return true;
  }
  return (await findAspMarkerFile(dirPath)) !== null;
};

const hasWorkspaceMarker = async (dirPath: string): Promise<boolean> => {
  if (
    (await filesystemPathService.pathExists(path.join(dirPath, "pnpm-workspace.yaml"))) ||
    (await filesystemPathService.pathExists(path.join(dirPath, "go.work")))
  ) {
    return true;
  }

  const rawPkg = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, "package.json"),
  );
  if (rawPkg !== null) {
    const parsed = filesystemPathService.parseJsonObjectSafely(rawPkg);
    if (parsed !== null && parsed["workspaces"] !== undefined) {
      return true;
    }
  }

  const rawCargo = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, "Cargo.toml"),
  );
  if (rawCargo !== null && rawCargo.includes("[workspace]")) {
    return true;
  }

  return false;
};

const formatSignalLabel = (baseRoot: string, scanDir: string, detail: string): string => {
  const relative = path.relative(baseRoot, scanDir).replace(/\\/g, "/");
  return relative.length > 0 && !relative.startsWith("..") ? `${relative}/${detail}` : detail;
};

interface NodeEcosystemRule {
  readonly packages: readonly string[];
  readonly languageSlug?: string;
  readonly frameworkSlug?: string;
  readonly labelOrder?: readonly string[];
}

const NODE_ECOSYSTEM_RULES: readonly NodeEcosystemRule[] = [
  {
    packages: ["typescript"],
    languageSlug: "typescript-best-practices",
  },
  {
    packages: ["tailwindcss", "sass"],
    languageSlug: "css-styling-best-practices",
    labelOrder: ["tailwindcss", "sass"],
  },
  {
    packages: ["bootstrap", "react-bootstrap", "@ng-bootstrap/ng-bootstrap", "bootstrap-vue-next"],
    frameworkSlug: "bootstrap-best-practices",
    labelOrder: ["bootstrap"],
  },
  {
    packages: ["jquery"],
    languageSlug: "javascript-best-practices",
    labelOrder: ["jquery"],
  },
  {
    packages: ["vue", "nuxt", "pinia", "vitepress", "@vuejs/core", "vue-router"],
    frameworkSlug: "vue-best-practices",
    labelOrder: ["vue"],
  },
  {
    packages: ["@angular/core"],
    languageSlug: "typescript-best-practices",
    frameworkSlug: "angular-best-practices",
  },
  {
    packages: ["angular", "angular-route", "@uirouter/angularjs"],
    frameworkSlug: "angular-best-practices",
    labelOrder: ["angular"],
  },
  {
    packages: ["react", "react-dom", "next", "@remix-run/react", "gatsby"],
    frameworkSlug: "react-nextjs-best-practices",
    labelOrder: ["next", "react"],
  },
  {
    packages: ["@nestjs/core"],
    languageSlug: "typescript-best-practices",
    frameworkSlug: "nestjs-best-practices",
  },
  {
    packages: ["hono", "@hono/node-server", "express", "fastify", "koa"],
    frameworkSlug: "express-hono-best-practices",
    labelOrder: ["hono", "fastify", "koa", "express"],
  },
];

const applyNodeEcosystemRules = (
  deps: ReadonlySet<string>,
  languages: Set<string>,
  frameworks: Set<string>,
): readonly string[] => {
  const matchedPackages: string[] = [];
  for (const rule of NODE_ECOSYSTEM_RULES) {
    const matchedDep = rule.packages.find((pkg) => deps.has(pkg));
    if (matchedDep === undefined) {
      continue;
    }
    if (rule.languageSlug !== undefined) {
      languages.add(rule.languageSlug);
    }
    if (rule.frameworkSlug !== undefined) {
      frameworks.add(rule.frameworkSlug);
    }
    const label =
      rule.labelOrder?.find((candidate) => deps.has(candidate)) ??
      rule.labelOrder?.[rule.labelOrder.length - 1] ??
      matchedDep;
    matchedPackages.push(label);
  }
  return matchedPackages;
};

export class ManifestProjectStackDetector implements ProjectStackDetector {
  public async detect(workspacePath: string): Promise<DetectedStack> {
    const languages = new Set<string>();
    const frameworks = new Set<string>();
    const signals: string[] = [];

    const scanDirectories = await this.collectDirectoriesToScan(path.resolve(workspacePath));
    for (const scanDir of scanDirectories) {
      await this.detectNodeEcosystem(workspacePath, scanDir, languages, frameworks, signals);
      await this.detectJavaEcosystem(workspacePath, scanDir, languages, frameworks, signals);
      await this.detectPythonEcosystem(workspacePath, scanDir, languages, frameworks, signals);
      await this.detectGoEcosystem(workspacePath, scanDir, languages, frameworks, signals);
      await this.detectRustEcosystem(workspacePath, scanDir, languages, signals);
      await this.detectHtmlEcosystem(workspacePath, scanDir, languages, signals);
      await this.detectPhpEcosystem(workspacePath, scanDir, languages, signals);
      await this.detectCCppEcosystem(workspacePath, scanDir, languages, signals);
      await this.detectDotNetEcosystem(workspacePath, scanDir, languages, frameworks, signals);
    }

    return {
      workspacePath,
      languageSlugs: Array.from(languages).sort((left, right) => left.localeCompare(right)),
      frameworkSlugs: Array.from(frameworks).sort((left, right) => left.localeCompare(right)),
      signals,
    };
  }

  private async collectDirectoriesToScan(startDir: string): Promise<readonly string[]> {
    const orderedDirs: string[] = [];
    const seen = new Set<string>();

    const hasLocalManifest = await hasAnyManifest(startDir);
    if (hasLocalManifest) {
      appendUniqueDir(orderedDirs, seen, startDir);
    }

    let currentDir = startDir;
    for (let depth = 0; depth < MAX_ANCESTOR_WALK_DEPTH; depth += 1) {
      const parentDir = path.dirname(currentDir);
      if (parentDir === currentDir) {
        break;
      }

      const isParentManifestDir = await hasAnyManifest(parentDir);
      const isParentWorkspace = await hasWorkspaceMarker(parentDir);
      const isParentGitRoot = await filesystemPathService.pathExists(path.join(parentDir, ".git"));

      if ((!hasLocalManifest && isParentManifestDir) || isParentWorkspace) {
        appendUniqueDir(orderedDirs, seen, parentDir);
      }

      if (isParentWorkspace || isParentGitRoot) {
        break;
      }
      currentDir = parentDir;
    }

    if (orderedDirs.length === 0) {
      appendUniqueDir(orderedDirs, seen, startDir);
    }

    const isWorkspaceRoot = await hasWorkspaceMarker(startDir);
    const childDirs = await listChildDirectories(startDir);

    for (const childDir of childDirs) {
      const childName = path.basename(childDir);
      if (WORKSPACE_CONTAINER_DIRS.has(childName)) {
        const nestedMembers = await listChildDirectories(childDir);
        for (const memberDir of nestedMembers) {
          appendUniqueDir(orderedDirs, seen, memberDir);
        }
        continue;
      }

      const isMultiRepoMember =
        !hasLocalManifest && (await filesystemPathService.pathExists(path.join(childDir, ".git")));
      if (isWorkspaceRoot || isMultiRepoMember) {
        appendUniqueDir(orderedDirs, seen, childDir);
      }
    }

    return orderedDirs;
  }

  private async detectNodeEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    if (await filesystemPathService.pathExists(path.join(scanDir, "tsconfig.json"))) {
      languages.add("typescript-best-practices");
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "tsconfig.json"));
    }

    if (await filesystemPathService.pathExists(path.join(scanDir, "jsconfig.json"))) {
      languages.add("javascript-best-practices");
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "jsconfig.json"));
    }

    const rawPackageJson = await filesystemPathService.readTextFileIfPresent(
      path.join(scanDir, "package.json"),
    );
    if (rawPackageJson === null) {
      return;
    }

    const parsedPackageJson = filesystemPathService.parseJsonObjectSafely(rawPackageJson);
    if (parsedPackageJson === null) {
      return;
    }

    const deps = collectDependencyNames(parsedPackageJson);
    const matchedPackages = applyNodeEcosystemRules(deps, languages, frameworks);

    if (matchedPackages.length > 0) {
      signals.push(
        formatSignalLabel(workspaceRoot, scanDir, `package.json:${matchedPackages.join(",")}`),
      );
    }
  }

  private async detectJavaEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    for (const fileName of JAVA_MANIFEST_FILES) {
      const content = await filesystemPathService.readTextFileIfPresent(
        path.join(scanDir, fileName),
      );
      if (content === null) {
        continue;
      }
      languages.add("java-best-practices");
      if (/\bkotlin\b/i.test(content)) {
        languages.add("kotlin-best-practices");
      }
      const hasSpringBoot =
        content.includes("spring-boot") || content.includes("org.springframework.boot");
      if (hasSpringBoot) {
        frameworks.add("spring-boot-best-practices");
        signals.push(formatSignalLabel(workspaceRoot, scanDir, `${fileName}:spring-boot`));
      } else {
        signals.push(formatSignalLabel(workspaceRoot, scanDir, fileName));
      }
    }
  }

  private async detectPythonEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    for (const fileName of PYTHON_MANIFEST_FILES) {
      const content = await filesystemPathService.readTextFileIfPresent(
        path.join(scanDir, fileName),
      );
      if (content === null) {
        continue;
      }
      languages.add("python-best-practices");
      const lowerContent = content.toLowerCase();
      if (lowerContent.includes("fastapi")) {
        frameworks.add("fastapi-best-practices");
        signals.push(formatSignalLabel(workspaceRoot, scanDir, `${fileName}:fastapi`));
      }
      if (lowerContent.includes("django")) {
        frameworks.add("django-best-practices");
        signals.push(formatSignalLabel(workspaceRoot, scanDir, `${fileName}:django`));
      }
      if (!lowerContent.includes("fastapi") && !lowerContent.includes("django")) {
        signals.push(formatSignalLabel(workspaceRoot, scanDir, fileName));
      }
    }
  }

  private async detectGoEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    const content = await filesystemPathService.readTextFileIfPresent(path.join(scanDir, "go.mod"));
    if (content === null) {
      return;
    }
    languages.add("go-best-practices");
    const hasHttpFramework = GO_HTTP_FRAMEWORK_MARKERS.some((marker) => content.includes(marker));
    if (hasHttpFramework) {
      frameworks.add("go-http-frameworks-best-practices");
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "go.mod:http-framework"));
    } else {
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "go.mod"));
    }
  }

  private async detectRustEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    signals: string[],
  ): Promise<void> {
    if (await filesystemPathService.pathExists(path.join(scanDir, "Cargo.toml"))) {
      languages.add("rust-best-practices");
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "Cargo.toml"));
    }
  }

  private async detectHtmlEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    signals: string[],
  ): Promise<void> {
    for (const relativeHtmlPath of HTML_ENTRY_FILES) {
      if (await filesystemPathService.pathExists(path.join(scanDir, relativeHtmlPath))) {
        languages.add("html-best-practices");
        signals.push(formatSignalLabel(workspaceRoot, scanDir, relativeHtmlPath));
        return;
      }
    }
  }

  private async detectPhpEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    signals: string[],
  ): Promise<void> {
    if (await filesystemPathService.pathExists(path.join(scanDir, "composer.json"))) {
      languages.add("php-best-practices");
      signals.push(formatSignalLabel(workspaceRoot, scanDir, "composer.json"));
    }
  }

  private async detectCCppEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    signals: string[],
  ): Promise<void> {
    for (const fileName of C_CPP_MANIFEST_FILES) {
      if (await filesystemPathService.pathExists(path.join(scanDir, fileName))) {
        languages.add("c-cpp-best-practices");
        signals.push(formatSignalLabel(workspaceRoot, scanDir, fileName));
        return;
      }
    }
  }

  private async detectDotNetEcosystem(
    workspaceRoot: string,
    scanDir: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    const projectFile = await findDotNetProjectFile(scanDir);
    const aspMarkerFile = await findAspMarkerFile(scanDir);
    if (projectFile === null && aspMarkerFile === null) {
      return;
    }

    const fileNames = await readDirectoryFileNames(scanDir);
    const hasAspProject = await hasAspDotNetProjectReference(scanDir, fileNames);

    if (projectFile !== null) {
      languages.add("csharp-dotnet-best-practices");
      const signalDetail = hasAspProject ? `${projectFile}:aspnet` : projectFile;
      signals.push(formatSignalLabel(workspaceRoot, scanDir, signalDetail));
    }

    if (hasAspProject || aspMarkerFile !== null) {
      frameworks.add("asp-aspnet-best-practices");
      if (aspMarkerFile !== null) {
        signals.push(formatSignalLabel(workspaceRoot, scanDir, aspMarkerFile));
      }
    }
  }
}
