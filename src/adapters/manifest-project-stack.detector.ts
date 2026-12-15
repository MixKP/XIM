import { readFile } from "node:fs/promises";
import path from "node:path";
import type { DetectedStack, ProjectStackDetector } from "../domain/project-stack.js";
import { isPlainRecord, pathExists } from "./filesystem-path.js";

function collectDependencyNames(pkgJson: Record<string, unknown>): ReadonlySet<string> {
  const names = new Set<string>();
  const dependencySections = ["dependencies", "devDependencies", "peerDependencies"];

  for (const sectionName of dependencySections) {
    const section = pkgJson[sectionName];
    if (isPlainRecord(section)) {
      for (const packageName of Object.keys(section)) {
        names.add(packageName);
      }
    }
  }
  return names;
}

async function readTextIfPresent(filePath: string): Promise<string | null> {
  if (!(await pathExists(filePath))) {
    return null;
  }
  return readFile(filePath, "utf8");
}

function parseJsonSafely(rawText: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    return isPlainRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export class ManifestProjectStackDetector implements ProjectStackDetector {
  public async detect(workspacePath: string): Promise<DetectedStack> {
    const languages = new Set<string>();
    const frameworks = new Set<string>();
    const signals: string[] = [];

    await this.detectNodeEcosystem(workspacePath, languages, frameworks, signals);
    await this.detectJavaEcosystem(workspacePath, languages, frameworks, signals);
    await this.detectPythonEcosystem(workspacePath, languages, frameworks, signals);
    await this.detectGoEcosystem(workspacePath, languages, frameworks, signals);
    await this.detectRustEcosystem(workspacePath, languages, signals);

    return {
      workspacePath,
      languageSlugs: Array.from(languages).sort((left, right) => left.localeCompare(right)),
      frameworkSlugs: Array.from(frameworks).sort((left, right) => left.localeCompare(right)),
      signals,
    };
  }

  private async detectNodeEcosystem(
    workspacePath: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    if (await pathExists(path.join(workspacePath, "tsconfig.json"))) {
      languages.add("typescript-best-practices");
      signals.push("tsconfig.json");
    }

    const rawPackageJson = await readTextIfPresent(path.join(workspacePath, "package.json"));
    if (rawPackageJson === null) {
      return;
    }

    const parsedPackageJson = parseJsonSafely(rawPackageJson);
    if (parsedPackageJson === null) {
      return;
    }

    const deps = collectDependencyNames(parsedPackageJson);
    const matchedPackages: string[] = [];

    if (deps.has("typescript")) {
      languages.add("typescript-best-practices");
      matchedPackages.push("typescript");
    }
    if (deps.has("vue") || deps.has("nuxt") || deps.has("pinia")) {
      frameworks.add("vue-best-practices");
      matchedPackages.push("vue");
    }
    if (deps.has("@angular/core")) {
      frameworks.add("angular-best-practices");
      languages.add("typescript-best-practices");
      matchedPackages.push("@angular/core");
    }
    if (deps.has("react") || deps.has("next")) {
      frameworks.add("react-nextjs-best-practices");
      matchedPackages.push(deps.has("next") ? "next" : "react");
    }
    if (deps.has("@nestjs/core")) {
      frameworks.add("nestjs-best-practices");
      languages.add("typescript-best-practices");
      matchedPackages.push("@nestjs/core");
    }
    if (deps.has("hono") || deps.has("express")) {
      frameworks.add("express-hono-best-practices");
      matchedPackages.push(deps.has("hono") ? "hono" : "express");
    }

    if (matchedPackages.length > 0) {
      signals.push(`package.json:${matchedPackages.join(",")}`);
    }
  }

  private async detectJavaEcosystem(
    workspacePath: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    const javaManifests = ["pom.xml", "build.gradle", "build.gradle.kts"];
    for (const fileName of javaManifests) {
      const content = await readTextIfPresent(path.join(workspacePath, fileName));
      if (content === null) {
        continue;
      }
      languages.add("java-best-practices");
      const hasSpringBoot =
        content.includes("spring-boot") || content.includes("org.springframework.boot");
      if (hasSpringBoot) {
        frameworks.add("spring-boot-best-practices");
        signals.push(`${fileName}:spring-boot`);
      } else {
        signals.push(fileName);
      }
    }
  }

  private async detectPythonEcosystem(
    workspacePath: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    const pythonManifests = ["pyproject.toml", "requirements.txt"];
    for (const fileName of pythonManifests) {
      const content = await readTextIfPresent(path.join(workspacePath, fileName));
      if (content === null) {
        continue;
      }
      languages.add("python-best-practices");
      if (content.toLowerCase().includes("fastapi")) {
        frameworks.add("fastapi-best-practices");
        signals.push(`${fileName}:fastapi`);
      } else {
        signals.push(fileName);
      }
    }
  }

  private async detectGoEcosystem(
    workspacePath: string,
    languages: Set<string>,
    frameworks: Set<string>,
    signals: string[],
  ): Promise<void> {
    const content = await readTextIfPresent(path.join(workspacePath, "go.mod"));
    if (content === null) {
      return;
    }
    languages.add("go-best-practices");
    const hasHttpFramework =
      content.includes("gin-gonic/gin") ||
      content.includes("labstack/echo") ||
      content.includes("gofiber/fiber");
    if (hasHttpFramework) {
      frameworks.add("go-http-frameworks-best-practices");
      signals.push("go.mod:http-framework");
    } else {
      signals.push("go.mod");
    }
  }

  private async detectRustEcosystem(
    workspacePath: string,
    languages: Set<string>,
    signals: string[],
  ): Promise<void> {
    if (await pathExists(path.join(workspacePath, "Cargo.toml"))) {
      languages.add("rust-best-practices");
      signals.push("Cargo.toml");
    }
  }
}
