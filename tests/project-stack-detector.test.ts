import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ManifestProjectStackDetector } from "../src/adapters/class/manifest-project-stack-detector.js";

void describe("ManifestProjectStackDetector", () => {
  void it("detects TypeScript and Vue from tsconfig.json and package.json", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-vue-"));
    const vueRouterDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-vue-router-"));
    const htmlDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-html-"));
    try {
      await writeFile(path.join(tempDir, "tsconfig.json"), "{}\n", "utf8");
      await writeFile(
        path.join(tempDir, "package.json"),
        JSON.stringify({
          dependencies: { vue: "^3.5.0", pinia: "^2.2.0" },
          devDependencies: { typescript: "^5.8.0" },
        }),
        "utf8",
      );
      await writeFile(
        path.join(vueRouterDir, "package.json"),
        JSON.stringify({ dependencies: { "vue-router": "^4.5.0" } }),
        "utf8",
      );
      await writeFile(path.join(htmlDir, "index.html"), "<!DOCTYPE html><html></html>\n", "utf8");

      const detector = new ManifestProjectStackDetector();
      const stack = await detector.detect(tempDir);

      assert.deepEqual(stack.languageSlugs, ["typescript-best-practices"]);
      assert.deepEqual(stack.frameworkSlugs, ["vue-best-practices"]);

      const vueRouterStack = await detector.detect(vueRouterDir);
      assert.deepEqual(vueRouterStack.frameworkSlugs, ["vue-best-practices"]);

      const htmlStack = await detector.detect(htmlDir);
      assert.deepEqual(htmlStack.languageSlugs, ["html-best-practices"]);
      assert.deepEqual(htmlStack.frameworkSlugs, []);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
      await rm(vueRouterDir, { recursive: true, force: true });
      await rm(htmlDir, { recursive: true, force: true });
    }
  });

  void it("detects Angular, Java Spring Boot, Python FastAPI, Go Gin, and Rust manifests", async () => {
    const angularDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-angular-"));
    const legacyNgJsDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-angularjs-"));
    const javaDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-java-"));
    const polyglotDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-polyglot-"));

    try {
      await writeFile(
        path.join(angularDir, "package.json"),
        JSON.stringify({ dependencies: { "@angular/core": "^19.0.0" } }),
        "utf8",
      );
      await writeFile(
        path.join(legacyNgJsDir, "package.json"),
        JSON.stringify({ dependencies: { angular: "^1.8.3", "angular-route": "^1.8.3" } }),
        "utf8",
      );
      await writeFile(
        path.join(javaDir, "pom.xml"),
        "<project><artifactId>spring-boot-starter-web</artifactId></project>\n",
        "utf8",
      );
      await writeFile(
        path.join(polyglotDir, "pyproject.toml"),
        'dependencies = ["fastapi>=0.115.0"]\n',
        "utf8",
      );
      await writeFile(
        path.join(polyglotDir, "go.mod"),
        "module example.com/app\nrequire github.com/gin-gonic/gin v1.10.0\n",
        "utf8",
      );
      await writeFile(path.join(polyglotDir, "Cargo.toml"), '[package]\nname = "demo"\n', "utf8");

      const detector = new ManifestProjectStackDetector();

      const angularStack = await detector.detect(angularDir);
      assert.deepEqual(angularStack.languageSlugs, ["typescript-best-practices"]);
      assert.deepEqual(angularStack.frameworkSlugs, ["angular-best-practices"]);

      const legacyNgJsStack = await detector.detect(legacyNgJsDir);
      assert.deepEqual(legacyNgJsStack.languageSlugs, []);
      assert.deepEqual(legacyNgJsStack.frameworkSlugs, ["angular-best-practices"]);

      const javaStack = await detector.detect(javaDir);
      assert.deepEqual(javaStack.languageSlugs, ["java-best-practices"]);
      assert.deepEqual(javaStack.frameworkSlugs, ["spring-boot-best-practices"]);

      const polyglotStack = await detector.detect(polyglotDir);
      assert.deepEqual(polyglotStack.languageSlugs, [
        "go-best-practices",
        "python-best-practices",
        "rust-best-practices",
      ]);
      assert.deepEqual(polyglotStack.frameworkSlugs, [
        "fastapi-best-practices",
        "go-http-frameworks-best-practices",
      ]);
    } finally {
      await rm(angularDir, { recursive: true, force: true });
      await rm(legacyNgJsDir, { recursive: true, force: true });
      await rm(javaDir, { recursive: true, force: true });
      await rm(polyglotDir, { recursive: true, force: true });
    }
  });

  void it("detects stacks across monorepo workspace members, deep subdirectories, and expanded ecosystem packages", async () => {
    const monoRoot = await mkdtemp(path.join(os.tmpdir(), "xim-stack-mono-"));
    try {
      await writeFile(
        path.join(monoRoot, "pnpm-workspace.yaml"),
        "packages:\n  - apps/*\n  - services/*\n",
        "utf8",
      );
      await writeFile(
        path.join(monoRoot, "package.json"),
        JSON.stringify({ devDependencies: { turbo: "^2.0.0", typescript: "^5.8.0" } }),
        "utf8",
      );

      const webComponentsDir = path.join(monoRoot, "apps", "web", "src", "components");
      const apiDir = path.join(monoRoot, "apps", "api");
      const billingDir = path.join(monoRoot, "services", "billing");
      const edgeDir = path.join(monoRoot, "services", "edge");
      await mkdir(webComponentsDir, { recursive: true });
      await mkdir(apiDir, { recursive: true });
      await mkdir(billingDir, { recursive: true });
      await mkdir(edgeDir, { recursive: true });

      await writeFile(
        path.join(monoRoot, "apps", "web", "package.json"),
        JSON.stringify({ dependencies: { vue: "^3.5.0" } }),
        "utf8",
      );
      await writeFile(
        path.join(apiDir, "package.json"),
        JSON.stringify({ dependencies: { "@nestjs/core": "^11.0.0", fastify: "^5.0.0" } }),
        "utf8",
      );
      await writeFile(
        path.join(billingDir, "pom.xml"),
        "<project><artifactId>spring-boot-starter-web</artifactId></project>\n",
        "utf8",
      );
      await writeFile(
        path.join(edgeDir, "go.mod"),
        "module example.com/edge\nrequire github.com/go-chi/chi/v5 v5.1.0\n",
        "utf8",
      );

      const detector = new ManifestProjectStackDetector();

      const rootStack = await detector.detect(monoRoot);
      assert.deepEqual(rootStack.languageSlugs, [
        "go-best-practices",
        "java-best-practices",
        "typescript-best-practices",
      ]);
      assert.deepEqual(rootStack.frameworkSlugs, [
        "express-hono-best-practices",
        "go-http-frameworks-best-practices",
        "nestjs-best-practices",
        "spring-boot-best-practices",
        "vue-best-practices",
      ]);

      const nestedStack = await detector.detect(webComponentsDir);
      assert.ok(nestedStack.languageSlugs.includes("typescript-best-practices"));
      assert.ok(nestedStack.frameworkSlugs.includes("vue-best-practices"));
    } finally {
      await rm(monoRoot, { recursive: true, force: true });
    }
  });
});
