import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { ArchitectureNodeKind } from "../../domain/model/architecture-diagram.js";
import type { ArchitectureTechSlug } from "../../domain/model/architecture-tech.js";
import {
  IGNORED_SCAN_DIRS,
  SOURCE_FILE_PATTERN,
  type PackageDependencyInfo,
} from "../model/directory-scan.js";
import { filesystemPathService } from "./filesystem-path-service.js";

const PACKAGE_DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
] as const;

const SPRING_BOOT_PATTERN = /spring-boot/i;
const FASTAPI_PATTERN = /fastapi/i;

const DIRECTORY_KIND_LOOKUP: Readonly<Record<string, ArchitectureNodeKind>> = {
  domain: "domain",
  core: "domain",
  entities: "domain",
  models: "domain",
  adapters: "adapter",
  repositories: "adapter",
  repository: "adapter",
  infra: "infra",
  infrastructure: "infra",
  deploy: "infra",
  docker: "infra",
  queue: "queue",
  events: "queue",
  workers: "queue",
  messaging: "queue",
  cache: "cache",
  redis: "cache",
  gateway: "gateway",
  edge: "gateway",
  ingress: "gateway",
  proxy: "gateway",
  db: "database",
  database: "database",
  prisma: "database",
  migrations: "database",
  web: "frontend",
  frontend: "frontend",
  ui: "frontend",
  components: "frontend",
  pages: "frontend",
  views: "frontend",
  cli: "api",
  mcp: "api",
  api: "api",
  cmd: "api",
  controllers: "api",
  controller: "api",
  routes: "api",
  server: "api",
  handlers: "api",
  service: "api",
  services: "api",
};

const classifyDirectoryKind = (dirName: string): ArchitectureNodeKind => {
  return DIRECTORY_KIND_LOOKUP[dirName.toLowerCase()] ?? "module";
};

const toDisplayLabel = (rawName: string): string => {
  return rawName
    .replace(/\.[a-z0-9]+$/i, "")
    .split(/[-_.]+/)
    .filter((segment) => segment.length > 0)
    .map((segment) => `${(segment[0] ?? "").toUpperCase()}${segment.slice(1)}`)
    .join(" ");
};

const listEntriesSafely = async (dirPath: string): Promise<readonly Dirent[]> => {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    return entries.sort((left, right) => left.name.localeCompare(right.name));
  } catch {
    return [];
  }
};

const collectSourceFiles = async (
  dirPath: string,
  maxDepth: number,
): Promise<readonly string[]> => {
  if (maxDepth < 0) {
    return [];
  }
  const entries = await listEntriesSafely(dirPath);
  const files: string[] = [];

  for (const entry of entries) {
    if (IGNORED_SCAN_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await collectSourceFiles(fullPath, maxDepth - 1);
      files.push(...nested);
    } else if (entry.isFile() && SOURCE_FILE_PATTERN.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
};

const readPackageDeps = async (dirPath: string): Promise<PackageDependencyInfo | null> => {
  const rawPkg = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, "package.json"),
  );
  if (rawPkg === null) {
    return null;
  }

  const parsed = filesystemPathService.parseJsonObjectSafely(rawPkg);
  if (parsed === null) {
    return null;
  }

  const packageName = typeof parsed["name"] === "string" ? parsed["name"] : null;
  const deps: string[] = [];
  for (const sectionName of PACKAGE_DEPENDENCY_SECTIONS) {
    const section = parsed[sectionName];
    if (filesystemPathService.isPlainRecord(section)) {
      deps.push(...Object.keys(section));
    }
  }
  return { packageName, dependencies: deps };
};

const detectDirectoryTech = async (dirPath: string): Promise<ArchitectureTechSlug | undefined> => {
  if (await filesystemPathService.pathExists(path.join(dirPath, "go.mod"))) {
    return "go";
  }
  if (await filesystemPathService.pathExists(path.join(dirPath, "Cargo.toml"))) {
    return "rust";
  }

  const pomXml = await filesystemPathService.readTextFileIfPresent(path.join(dirPath, "pom.xml"));
  const gradleFile =
    (await filesystemPathService.readTextFileIfPresent(path.join(dirPath, "build.gradle"))) ??
    (await filesystemPathService.readTextFileIfPresent(path.join(dirPath, "build.gradle.kts")));
  const javaManifest = pomXml ?? gradleFile;
  if (javaManifest !== null) {
    return SPRING_BOOT_PATTERN.test(javaManifest) ? "spring-boot" : "java";
  }

  const pyProject = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, "pyproject.toml"),
  );
  const requirements = await filesystemPathService.readTextFileIfPresent(
    path.join(dirPath, "requirements.txt"),
  );
  const pythonManifest = pyProject ?? requirements;
  if (pythonManifest !== null) {
    return FASTAPI_PATTERN.test(pythonManifest) ? "fastapi" : "python";
  }

  const pkgInfo = await readPackageDeps(dirPath);
  if (pkgInfo !== null) {
    const depSet = new Set(pkgInfo.dependencies.map((dep) => dep.toLowerCase()));
    if (depSet.has("next")) {
      return "nextjs";
    }
    if (depSet.has("@nestjs/core")) {
      return "nestjs";
    }
    if (depSet.has("@angular/core")) {
      return "angular";
    }
    if (depSet.has("vue") || depSet.has("nuxt")) {
      return "vue";
    }
    if (depSet.has("react")) {
      return "react";
    }
    if (depSet.has("hono")) {
      return "hono";
    }
    if (
      depSet.has("typescript") ||
      (await filesystemPathService.pathExists(path.join(dirPath, "tsconfig.json")))
    ) {
      return "typescript";
    }
    return "nodejs";
  }

  return undefined;
};

class DirectoryTechService {
  public classifyDirectoryKind(dirName: string): ArchitectureNodeKind {
    return classifyDirectoryKind(dirName);
  }

  public toDisplayLabel(rawName: string): string {
    return toDisplayLabel(rawName);
  }

  public listEntriesSafely(dirPath: string): Promise<readonly Dirent[]> {
    return listEntriesSafely(dirPath);
  }

  public collectSourceFiles(dirPath: string, maxDepth: number): Promise<readonly string[]> {
    return collectSourceFiles(dirPath, maxDepth);
  }

  public readTextIfExists(filePath: string): Promise<string | null> {
    return filesystemPathService.readTextFileIfPresent(filePath);
  }

  public readPackageDeps(dirPath: string): Promise<PackageDependencyInfo | null> {
    return readPackageDeps(dirPath);
  }

  public detectDirectoryTech(dirPath: string): Promise<ArchitectureTechSlug | undefined> {
    return detectDirectoryTech(dirPath);
  }
}

export const directoryTechService = new DirectoryTechService();
