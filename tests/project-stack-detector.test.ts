import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ManifestProjectStackDetector } from "../src/adapters/manifest-project-stack.detector.js";

void describe("ManifestProjectStackDetector", () => {
  void it("detects TypeScript and Vue from tsconfig.json and package.json", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-vue-"));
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

      const detector = new ManifestProjectStackDetector();
      const stack = await detector.detect(tempDir);

      assert.deepEqual(stack.languageSlugs, ["typescript-best-practices"]);
      assert.deepEqual(stack.frameworkSlugs, ["vue-best-practices"]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  void it("detects Angular, Java Spring Boot, Python FastAPI, Go Gin, and Rust manifests", async () => {
    const angularDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-angular-"));
    const javaDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-java-"));
    const polyglotDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-polyglot-"));

    try {
      await writeFile(
        path.join(angularDir, "package.json"),
        JSON.stringify({ dependencies: { "@angular/core": "^19.0.0" } }),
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
      await rm(javaDir, { recursive: true, force: true });
      await rm(polyglotDir, { recursive: true, force: true });
    }
  });
});
