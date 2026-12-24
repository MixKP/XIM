import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";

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

  void it("detects C/C++, C#/.NET, PHP, Kotlin, Django, JavaScript/jQuery, and CSS/Tailwind manifests", async () => {
    const cppDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-cpp-"));
    const csharpDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-csharp-"));
    const phpDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-php-"));
    const kotlinDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-kotlin-"));
    const djangoDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-django-"));
    const webJsCssDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-jscss-"));
    const bootstrapDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-bootstrap-"));

    try {
      await writeFile(path.join(cppDir, "CMakeLists.txt"), "project(engine)\n", "utf8");
      await writeFile(
        path.join(csharpDir, "Billing.csproj"),
        '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
        "utf8",
      );
      await writeFile(path.join(phpDir, "composer.json"), '{"name":"acme/app"}\n', "utf8");
      await writeFile(
        path.join(kotlinDir, "build.gradle.kts"),
        'plugins { kotlin("jvm") version "2.1.0" }\n// spring-boot\n',
        "utf8",
      );
      await writeFile(
        path.join(djangoDir, "pyproject.toml"),
        'dependencies = ["django>=5.1"]\n',
        "utf8",
      );
      await writeFile(path.join(webJsCssDir, "jsconfig.json"), "{}\n", "utf8");
      await writeFile(
        path.join(webJsCssDir, "package.json"),
        JSON.stringify({ dependencies: { jquery: "^3.7.1", tailwindcss: "^4.0.0" } }),
        "utf8",
      );
      await writeFile(
        path.join(bootstrapDir, "package.json"),
        JSON.stringify({ dependencies: { bootstrap: "^5.3.3" } }),
        "utf8",
      );

      const detector = new ManifestProjectStackDetector();

      assert.deepEqual((await detector.detect(cppDir)).languageSlugs, ["c-cpp-best-practices"]);
      assert.deepEqual((await detector.detect(csharpDir)).languageSlugs, [
        "csharp-dotnet-best-practices",
      ]);
      assert.deepEqual((await detector.detect(phpDir)).languageSlugs, ["php-best-practices"]);

      const kotlinStack = await detector.detect(kotlinDir);
      assert.deepEqual(kotlinStack.languageSlugs, ["java-best-practices", "kotlin-best-practices"]);
      assert.deepEqual(kotlinStack.frameworkSlugs, ["spring-boot-best-practices"]);

      const djangoStack = await detector.detect(djangoDir);
      assert.deepEqual(djangoStack.languageSlugs, ["python-best-practices"]);
      assert.deepEqual(djangoStack.frameworkSlugs, ["django-best-practices"]);

      const webStack = await detector.detect(webJsCssDir);
      assert.deepEqual(webStack.languageSlugs, [
        "css-styling-best-practices",
        "javascript-best-practices",
      ]);

      const bootstrapStack = await detector.detect(bootstrapDir);
      assert.deepEqual(bootstrapStack.frameworkSlugs, ["bootstrap-best-practices"]);
    } finally {
      await rm(cppDir, { recursive: true, force: true });
      await rm(csharpDir, { recursive: true, force: true });
      await rm(phpDir, { recursive: true, force: true });
      await rm(kotlinDir, { recursive: true, force: true });
      await rm(djangoDir, { recursive: true, force: true });
      await rm(webJsCssDir, { recursive: true, force: true });
      await rm(bootstrapDir, { recursive: true, force: true });
    }
  });

  void it("detects ASP.NET Core Web SDK, legacy ASP.NET Web Pages, and Classic ASP manifests without misclassifying plain .NET libraries", async () => {
    const plainNetDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-plainnet-"));
    const aspNetCoreDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-aspnetcore-"));
    const webPagesDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-webpages-"));
    const classicAspDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-classicasp-"));

    try {
      await writeFile(
        path.join(plainNetDir, "Billing.csproj"),
        '<Project Sdk="Microsoft.NET.Sdk"></Project>\n',
        "utf8",
      );
      await writeFile(
        path.join(aspNetCoreDir, "Portal.csproj"),
        '<Project Sdk="Microsoft.NET.Sdk.Web"></Project>\n',
        "utf8",
      );
      await writeFile(
        path.join(webPagesDir, "_PageStart.cshtml"),
        '@{ Layout = "~/Shared/_Layout.cshtml"; }\n',
        "utf8",
      );
      await writeFile(
        path.join(webPagesDir, "Web.config"),
        "<configuration></configuration>\n",
        "utf8",
      );
      await writeFile(
        path.join(classicAspDir, "Global.asa"),
        '<script language="vbscript" runat="server"></script>\n',
        "utf8",
      );

      const detector = new ManifestProjectStackDetector();

      const plainNetStack = await detector.detect(plainNetDir);
      assert.deepEqual(plainNetStack.languageSlugs, ["csharp-dotnet-best-practices"]);
      assert.deepEqual(plainNetStack.frameworkSlugs, []);

      const aspNetCoreStack = await detector.detect(aspNetCoreDir);
      assert.deepEqual(aspNetCoreStack.languageSlugs, ["csharp-dotnet-best-practices"]);
      assert.deepEqual(aspNetCoreStack.frameworkSlugs, ["asp-aspnet-best-practices"]);

      const webPagesStack = await detector.detect(webPagesDir);
      assert.deepEqual(webPagesStack.frameworkSlugs, ["asp-aspnet-best-practices"]);

      const classicAspStack = await detector.detect(classicAspDir);
      assert.deepEqual(classicAspStack.frameworkSlugs, ["asp-aspnet-best-practices"]);
    } finally {
      await rm(plainNetDir, { recursive: true, force: true });
      await rm(aspNetCoreDir, { recursive: true, force: true });
      await rm(webPagesDir, { recursive: true, force: true });
      await rm(classicAspDir, { recursive: true, force: true });
    }
  });

  void it("detects .NET Framework 4.x projects (ToolsVersion, packages.config, App.config, .edmx, .svc, and legacy Web.config targetFramework)", async () => {
    const legacyLibDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-netfx-lib-"));
    const wcfEf6Dir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-netfx-wcf-"));
    const legacyWebDir = await mkdtemp(path.join(os.tmpdir(), "xim-stack-netfx-web-"));

    try {
      await writeFile(
        path.join(legacyLibDir, "LegacyCore.csproj"),
        '<Project ToolsVersion="15.0"><PropertyGroup><TargetFrameworkVersion>v4.8</TargetFrameworkVersion></PropertyGroup></Project>\n',
        "utf8",
      );
      await writeFile(path.join(legacyLibDir, "packages.config"), "<packages />\n", "utf8");
      await writeFile(path.join(legacyLibDir, "App.config"), "<configuration />\n", "utf8");

      await writeFile(path.join(wcfEf6Dir, "BillingModel.edmx"), "<edmx:Edmx />\n", "utf8");
      await writeFile(path.join(wcfEf6Dir, "OrderService.svc"), "<%@ ServiceHost %>\n", "utf8");
      await writeFile(path.join(wcfEf6Dir, "packages.config"), "<packages />\n", "utf8");

      await writeFile(
        path.join(legacyWebDir, "LegacyPortal.csproj"),
        '<Project ToolsVersion="15.0"><PropertyGroup><TargetFrameworkVersion>v4.8</TargetFrameworkVersion></PropertyGroup><ItemGroup><Reference Include="System.Web" /></ItemGroup></Project>\n',
        "utf8",
      );
      await writeFile(
        path.join(legacyWebDir, "Web.config"),
        '<configuration><system.web><compilation targetFramework="4.8" /></system.web></configuration>\n',
        "utf8",
      );

      const detector = new ManifestProjectStackDetector();

      const legacyLibStack = await detector.detect(legacyLibDir);
      assert.deepEqual(legacyLibStack.languageSlugs, ["csharp-dotnet-best-practices"]);
      assert.deepEqual(legacyLibStack.frameworkSlugs, ["dotnet-framework-best-practices"]);

      const wcfEf6Stack = await detector.detect(wcfEf6Dir);
      assert.deepEqual(wcfEf6Stack.languageSlugs, ["csharp-dotnet-best-practices"]);
      assert.deepEqual(wcfEf6Stack.frameworkSlugs, ["dotnet-framework-best-practices"]);

      const legacyWebStack = await detector.detect(legacyWebDir);
      assert.deepEqual(legacyWebStack.languageSlugs, ["csharp-dotnet-best-practices"]);
      assert.deepEqual(legacyWebStack.frameworkSlugs, [
        "asp-aspnet-best-practices",
        "dotnet-framework-best-practices",
      ]);
    } finally {
      await rm(legacyLibDir, { recursive: true, force: true });
      await rm(wcfEf6Dir, { recursive: true, force: true });
      await rm(legacyWebDir, { recursive: true, force: true });
    }
  });
});
