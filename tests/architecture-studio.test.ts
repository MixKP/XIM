import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { request as httpRequest } from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { architectureStudioPageService } from "../src/adapters/class/architecture/architecture-studio-page-service.js";
import { HttpArchitectureStudioLauncher } from "../src/adapters/class/architecture/http-architecture-studio-launcher.js";
import { httpJsonService } from "../src/adapters/class/foundation/http-json-service.js";
import { WorkspaceArchitectureRepository } from "../src/adapters/repository/workspace-architecture-repository.js";
import { filesystemPathService } from "../src/adapters/class/foundation/filesystem-path-service.js";
import { ArchCommand } from "../src/cli/class/commands/arch-command.js";
import { architectureAuditService } from "../src/domain/class/architecture/architecture-audit-service.js";
import type { ArchitectureDiagramSpec } from "../src/domain/model/architecture-diagram.js";
import { drawioXmlParserService } from "../src/domain/class/architecture/drawio-xml-parser-service.js";
import { drawioXmlRendererService } from "../src/domain/class/architecture/drawio-xml-renderer-service.js";
import { umlEdgeOverlapAuditService } from "../src/domain/class/architecture/uml-edge-overlap-audit-service.js";
import { DesignArchitectureTool } from "../src/mcp/class/tools/design-architecture-tool.js";
import { ReadArchitectureTool } from "../src/mcp/class/tools/read-architecture-tool.js";

void describe("Native draw.io architecture engine, xim arch popup studio & MCP tools", () => {
  void it("renders deterministic non-overlapping draw.io XML, round-trips cleanly, and flags Domain -> Database inversions", () => {
    const spec: ArchitectureDiagramSpec = {
      title: "Orders & Billing",
      layers: [
        { id: "api", label: "HTTP API", kind: "api" },
        { id: "domain", label: "Domain Core", kind: "domain" },
        { id: "db", label: "Database", kind: "database" },
      ],
      nodes: [
        { id: "orders-ctrl", label: "Orders Controller", layerId: "api", kind: "api" },
        { id: "order-svc", label: "Order & Pricing", layerId: "domain", kind: "domain" },
        { id: "postgres", label: "PostgreSQL", layerId: "db", kind: "database" },
      ],
      edges: [
        { from: "orders-ctrl", to: "order-svc", label: "creates order" },
        { from: "order-svc", to: "postgres", label: "direct SQL" },
      ],
    };

    const xml = drawioXmlRendererService.renderDrawioXml(spec);
    assert.match(xml, /<mxfile/);
    assert.match(xml, /Orders &amp; Billing/);
    assert.match(xml, /Order &amp; Pricing/);

    const parsed = drawioXmlParserService.parseDrawioXml(xml);
    assert.equal(parsed.title, "Orders & Billing");
    assert.equal(parsed.layers.length, 3);
    assert.equal(parsed.nodes.length, 3);
    assert.equal(parsed.edges.length, 2);

    const warnings = architectureAuditService.auditArchitectureBoundaries(parsed);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0]?.message ?? "", /Clean Architecture inversion/);
  });

  void it("parses human draw.io HTML labels and child edgeLabel cells without creating fake nodes", () => {
    const humanEditedXml = [
      '<mxfile host="app.diagrams.net">',
      '  <diagram id="d1" name="Edited Arch">',
      "    <mxGraphModel>",
      "      <root>",
      '        <mxCell id="0" />',
      '        <mxCell id="1" parent="0" />',
      '        <mxCell id="lane-1" value="Backend" style="swimlane;horizontal=1;" vertex="1" parent="1" />',
      '        <mxCell id="n-api" value="&lt;div&gt;Orders&amp;nbsp;API&lt;/div&gt;" style="rounded=1;html=1;" vertex="1" parent="lane-1" />',
      '        <mxCell id="n-cache" value="&lt;div&gt;Redis&amp;nbsp;Cache&lt;br&gt;Cluster&lt;/div&gt;" style="rounded=1;html=1;" vertex="1" parent="lane-1" />',
      '        <mxCell id="e-1" value="" style="edgeStyle=orthogonalEdgeStyle;" edge="1" parent="1" source="n-api" target="n-cache" />',
      '        <mxCell id="e-1-lbl" value="caches" style="edgeLabel;html=1;" vertex="1" connectable="0" parent="e-1" />',
      "      </root>",
      "    </mxGraphModel>",
      "  </diagram>",
      "</mxfile>",
    ].join("\n");

    const parsed = drawioXmlParserService.parseDrawioXml(humanEditedXml);
    assert.equal(parsed.title, "Edited Arch");
    assert.equal(parsed.layers.length, 1);
    assert.equal(parsed.nodes.length, 2);
    assert.ok(parsed.nodes.some((node) => node.label === "Orders API"));
    assert.ok(parsed.nodes.some((node) => node.label === "Redis Cache Cluster"));
    assert.equal(parsed.edges.length, 1);
    assert.equal(parsed.edges[0]?.label, "caches");
  });

  void it("auto-imports layered workspace architecture, serves draw.io studio, syncs PUT edits back to disk, and reads via MCP", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-arch-studio-"));
    try {
      await mkdir(path.join(tempWorkspace, "src", "domain"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "adapters"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "order.ts"),
        "export interface Order { readonly id: string; }\n",
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "adapters", "order-repo.ts"),
        'import type { Order } from "../domain/order.js";\nexport const sample: Order = { id: "1" };\n',
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");

      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });

      try {
        assert.equal(session.didAutoImportFromWorkspace, true);

        const htmlResponse = await fetch(`${session.studioUrl}/`);
        assert.equal(htmlResponse.status, 200);
        const htmlText = await htmlResponse.text();
        assert.match(htmlText, /https:\/\/embed\.diagrams\.net\//);
        assert.match(htmlText, /proto=json/);

        const getDiagramResponse = await fetch(`${session.studioUrl}/api/diagram`);
        assert.equal(getDiagramResponse.status, 200);
        const getDiagramPayload: unknown = await getDiagramResponse.json();
        assert.ok(filesystemPathService.isPlainRecord(getDiagramPayload));
        assert.equal(typeof getDiagramPayload["xml"], "string");
        const initialXml = String(getDiagramPayload["xml"]);
        assert.match(initialXml, /Order Repo/);

        const revisedXml = drawioXmlRendererService.renderDrawioXml({
          title: "Approved Architecture",
          layers: [
            { id: "domain", label: "Domain Core", kind: "domain" },
            { id: "adapters", label: "Adapters", kind: "adapter" },
          ],
          nodes: [
            { id: "order", label: "Order Entity", layerId: "domain", kind: "domain" },
            { id: "redis", label: "Redis Cache", layerId: "adapters", kind: "adapter" },
          ],
          edges: [{ from: "redis", to: "order", label: "implements cache port" }],
        });

        const putResponse = await fetch(`${session.studioUrl}/api/diagram`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ xml: revisedXml }),
        });
        assert.equal(putResponse.status, 200);
        const putPayload: unknown = await putResponse.json();
        assert.ok(filesystemPathService.isPlainRecord(putPayload));
        assert.equal(putPayload["ok"], true);
        assert.equal(putPayload["nodeCount"], 2);

        const persistedOnDisk = await readFile(diagramPath, "utf8");
        assert.match(persistedOnDisk, /Redis Cache/);

        const readTool = new ReadArchitectureTool(repository);
        const readResponse = await readTool.execute({ cwd: tempWorkspace });
        assert.equal(readResponse.isError, undefined);
        assert.match(readResponse.content[0]?.text ?? "", /Redis Cache -> Order Entity/);

        const closeResponse = await fetch(`${session.studioUrl}/api/close`, { method: "POST" });
        assert.equal(closeResponse.status, 200);
      } finally {
        await session.closeServer();
      }

      const designTool = new DesignArchitectureTool(repository, studioLauncher);
      const designed = await designTool.execute({
        cwd: tempWorkspace,
        title: "MCP Proposed Architecture",
        layers: [{ id: "domain", label: "Domain", kind: "domain" }],
        nodes: [{ id: "billing", label: "Billing Core", layerId: "domain", kind: "domain" }],
      });
      assert.equal(designed.isError, undefined);
      assert.match(designed.content[0]?.text ?? "", /Human Approval Gate/);

      const archCommand = new ArchCommand(repository, studioLauncher);
      assert.equal(await archCommand.execute(["show", "--cwd", tempWorkspace]), 0);
      assert.equal(await archCommand.execute(["import", "--no-open", "--cwd", tempWorkspace]), 0);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("renders multi-layer system design cards with embedded SVG tech logos, dashed infra swimlanes, and lossless subtitle/tech round-trip", () => {
    const spec: ArchitectureDiagramSpec = {
      title: "Polyglot Commerce System",
      layers: [
        { id: "edge", label: "Edge & Gateway", kind: "gateway" },
        { id: "services", label: "Microservices", kind: "api" },
        { id: "domain", label: "Domain Core", kind: "domain" },
        { id: "messaging", label: "Event Bus", kind: "queue" },
        { id: "storage", label: "Data & Cache", kind: "database" },
        { id: "runtime", label: "Container Runtime", kind: "infra" },
      ],
      nodes: [
        { id: "gw", label: "API Gateway", layerId: "edge", kind: "gateway", tech: "nginx" },
        {
          id: "order-go",
          label: "Golang Order Worker",
          layerId: "services",
          kind: "api",
          subtitle: "Go 1.23 • gRPC",
        },
        {
          id: "pricing-rust",
          label: "Pricing Engine",
          layerId: "services",
          kind: "api",
          tech: "rust",
          subtitle: "Axum • Tokio",
        },
        {
          id: "ml-python",
          label: "Fraud Scorer",
          layerId: "services",
          kind: "api",
          tech: "python",
        },
        {
          id: "billing-java",
          label: "Billing Service",
          layerId: "services",
          kind: "api",
          tech: "java",
        },
        { id: "order-core", label: "Order Aggregate", layerId: "domain", kind: "domain" },
        { id: "events", label: "Order Events", layerId: "messaging", kind: "queue", tech: "kafka" },
        { id: "mongo", label: "MongoDB Atlas", layerId: "storage", kind: "database" },
        {
          id: "docker-host",
          label: "Docker Cluster",
          layerId: "runtime",
          kind: "infra",
          tech: "docker",
        },
      ],
      edges: [
        { from: "gw", to: "order-go", label: "gRPC" },
        { from: "order-core", to: "events", label: "publishes directly" },
      ],
    };

    const xml = drawioXmlRendererService.renderDrawioXml(spec);
    assert.match(xml, /shape=label;/);
    assert.match(xml, /image=data:image\/svg\+xml,%3Csvg/);
    assert.equal(xml.includes("image=data:image/svg+xml;base64"), false);
    assert.match(xml, /dashed=1;/);
    assert.match(xml, /ximTech=go;/);
    assert.match(xml, /ximTech=rust;/);
    assert.match(xml, /ximTech=python;/);
    assert.match(xml, /ximTech=java;/);
    assert.match(xml, /ximTech=docker;/);
    assert.match(xml, /ximTech=mongodb;/);

    const parsed = drawioXmlParserService.parseDrawioXml(xml);
    assert.equal(parsed.layers.length, 6);
    assert.equal(parsed.nodes.length, 9);

    const goNode = parsed.nodes.find((node) => node.label === "Golang Order Worker");
    assert.ok(goNode !== undefined);
    assert.equal(goNode.tech, "go");
    assert.equal(goNode.subtitle, "Go 1.23 • gRPC");

    const mongoNode = parsed.nodes.find((node) => node.label === "MongoDB Atlas");
    assert.ok(mongoNode !== undefined);
    assert.equal(mongoNode.tech, "mongodb");

    const warnings = architectureAuditService.auditArchitectureBoundaries(parsed);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0]?.message ?? "", /Clean Architecture inversion/);
  });

  void it("exposes custom draw.io SVG tech library and 1-click POST /api/nodes insertion in xim arch studio", async () => {
    const libraryXml = drawioXmlRendererService.renderDrawioCustomLibraryXml();
    assert.match(libraryXml, /^<mxlibrary>\[/);
    assert.match(libraryXml, /Docker/);
    assert.match(libraryXml, /Go/);
    assert.match(libraryXml, /Rust/);
    assert.match(libraryXml, /Python/);
    assert.match(libraryXml, /Java/);
    assert.match(libraryXml, /Kafka/);

    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-arch-lib-"));
    try {
      const repository = new WorkspaceArchitectureRepository();
      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");

      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });

      try {
        const htmlText = await (await fetch(`${session.studioUrl}/`)).text();
        assert.match(htmlText, /configure=1/);
        assert.match(htmlText, /libraries=1/);
        assert.match(htmlText, /id="techSelect"/);

        const libResponse = await fetch(`${session.studioUrl}/api/library.xml`);
        assert.equal(libResponse.status, 200);
        const libText = await libResponse.text();
        assert.match(libText, /<mxlibrary>/);

        const insertResponse = await fetch(`${session.studioUrl}/api/nodes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tech: "kafka", label: "Order Events" }),
        });
        assert.equal(insertResponse.status, 200);
        const insertPayload: unknown = await insertResponse.json();
        assert.ok(filesystemPathService.isPlainRecord(insertPayload));
        assert.equal(insertPayload["ok"], true);
        assert.equal(typeof insertPayload["nodeCount"], "number");
        assert.ok(Number(insertPayload["nodeCount"]) >= 5);

        const persisted = await readFile(diagramPath, "utf8");
        assert.match(persisted, /Order Events/);
        assert.match(persisted, /ximTech=kafka;/);
      } finally {
        await session.closeServer();
      }
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("auto-scans polyglot Go and Docker Compose workspaces into multi-layer system design diagrams", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-arch-go-docker-"));
    try {
      await mkdir(path.join(tempWorkspace, "cmd", "api"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "internal", "domain"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "go.mod"),
        "module example.com/orders\n\ngo 1.23\n",
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "Dockerfile"),
        "FROM golang:1.23-alpine\nWORKDIR /app\n",
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "docker-compose.yml"),
        [
          "services:",
          "  postgres:",
          "    image: postgres:16-alpine",
          "  redis:",
          "    image: redis:7-alpine",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "internal", "domain", "order.go"),
        "package domain\n\ntype Order struct { ID string }\n",
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "cmd", "api", "main.go"),
        'package main\n\nimport "example.com/orders/internal/domain"\n\nfunc main() { _ = domain.Order{} }\n',
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const scanned = await repository.scanWorkspaceArchitecture(tempWorkspace);

      const apiNode = scanned.nodes.find((node) => node.id === "cmd-api");
      const domainNode = scanned.nodes.find((node) => node.id === "internal-domain");
      assert.ok(apiNode !== undefined);
      assert.ok(domainNode !== undefined);
      assert.equal(apiNode.tech, "go");
      assert.equal(domainNode.tech, "go");
      assert.ok(
        scanned.edges.some((edge) => edge.from === "cmd-api" && edge.to === "internal-domain"),
      );

      const infraLayer = scanned.layers.find((layer) => layer.kind === "infra");
      assert.ok(infraLayer !== undefined);
      assert.ok(scanned.nodes.some((node) => node.tech === "postgresql"));
      assert.ok(scanned.nodes.some((node) => node.tech === "redis"));
      assert.ok(scanned.nodes.some((node) => node.tech === "docker"));
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("audits Phase 2 DFD data-store violations, ADP circular dependencies, and BVA Fan-Out coupling", () => {
    const dfdAndCycleSpec: ArchitectureDiagramSpec = {
      title: "DFD & Cycle Audit",
      layers: [
        { id: "ui", label: "Frontend", kind: "frontend" },
        { id: "ext", label: "External", kind: "external" },
        { id: "svc", label: "Services", kind: "api" },
        { id: "data", label: "Storage", kind: "database" },
      ],
      nodes: [
        { id: "web-ui", label: "Web UI", layerId: "ui", kind: "frontend" },
        { id: "stripe-webhook", label: "Stripe Webhook", layerId: "ext", kind: "external" },
        { id: "svc-a", label: "Order Service", layerId: "svc", kind: "api" },
        { id: "svc-b", label: "Billing Service", layerId: "svc", kind: "api" },
        { id: "svc-c", label: "Inventory Service", layerId: "svc", kind: "api" },
        { id: "orders-db", label: "Orders DB", layerId: "data", kind: "database" },
        { id: "session-redis", label: "Session Redis", kind: "cache" },
      ],
      edges: [
        { from: "web-ui", to: "orders-db", label: "direct query" },
        { from: "stripe-webhook", to: "session-redis", label: "direct write" },
        { from: "orders-db", to: "session-redis", label: "direct sync" },
        { from: "svc-a", to: "svc-b" },
        { from: "svc-b", to: "svc-c" },
        { from: "svc-c", to: "svc-a" },
      ],
    };

    const warnings = architectureAuditService.auditArchitectureBoundaries(dfdAndCycleSpec);
    const trustBoundaryWarnings = warnings.filter((warning) =>
      /DFD trust-boundary violation/.test(warning.message),
    );
    const dataStoreWarnings = warnings.filter((warning) =>
      /DFD data-store violation/.test(warning.message),
    );
    const cycleWarnings = warnings.filter((warning) =>
      /Circular dependency \(ADP violation\)/.test(warning.message),
    );

    assert.equal(trustBoundaryWarnings.length, 2);
    assert.equal(dataStoreWarnings.length, 1);
    assert.equal(cycleWarnings.length, 1);

    const boundedHubSpec: ArchitectureDiagramSpec = {
      title: "Bounded Fan-Out (Max = 5)",
      layers: [],
      nodes: [
        { id: "hub-5", label: "Coordinator 5", kind: "api" },
        { id: "t1", label: "Target 1", kind: "domain" },
        { id: "t2", label: "Target 2", kind: "domain" },
        { id: "t3", label: "Target 3", kind: "domain" },
        { id: "t4", label: "Target 4", kind: "domain" },
        { id: "t5", label: "Target 5", kind: "domain" },
      ],
      edges: [
        { from: "hub-5", to: "t1" },
        { from: "hub-5", to: "t2" },
        { from: "hub-5", to: "t3" },
        { from: "hub-5", to: "t4" },
        { from: "hub-5", to: "t5" },
      ],
    };

    const boundedWarnings = architectureAuditService.auditArchitectureBoundaries(boundedHubSpec);
    assert.equal(
      boundedWarnings.filter((warning) => /High Fan-Out coupling/.test(warning.message)).length,
      0,
    );

    const overloadedHubSpec: ArchitectureDiagramSpec = {
      title: "Overloaded Fan-Out (Max + 1 = 6)",
      layers: [],
      nodes: [
        { id: "hub-6", label: "God Orchestrator", kind: "api" },
        { id: "t1", label: "Target 1", kind: "domain" },
        { id: "t2", label: "Target 2", kind: "domain" },
        { id: "t3", label: "Target 3", kind: "domain" },
        { id: "t4", label: "Target 4", kind: "domain" },
        { id: "t5", label: "Target 5", kind: "domain" },
        { id: "t6", label: "Target 6", kind: "domain" },
      ],
      edges: [
        { from: "hub-6", to: "t1" },
        { from: "hub-6", to: "t1", label: "duplicate edge" },
        { from: "hub-6", to: "t2" },
        { from: "hub-6", to: "t3" },
        { from: "hub-6", to: "t4" },
        { from: "hub-6", to: "t5" },
        { from: "hub-6", to: "t6" },
      ],
    };

    const overloadedWarnings =
      architectureAuditService.auditArchitectureBoundaries(overloadedHubSpec);
    const fanOutWarnings = overloadedWarnings.filter((warning) =>
      /High Fan-Out coupling.*6 components/.test(warning.message),
    );
    assert.equal(fanOutWarnings.length, 1);
  });

  void it("reverse-engineers undocumented legacy workspaces via ReadArchitectureTool shouldAutoImportIfMissing and ArchCommand show", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-legacy-reveng-"));
    try {
      await mkdir(path.join(tempWorkspace, "src", "domain"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "adapters"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "invoice.ts"),
        "export interface Invoice { readonly id: string; }\n",
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "adapters", "invoice-store.ts"),
        'import type { Invoice } from "../domain/invoice.js";\nexport const sample: Invoice = { id: "1" };\n',
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");
      const readTool = new ReadArchitectureTool(repository);
      const mcpResponse = await readTool.execute({
        cwd: tempWorkspace,
        shouldAutoImportIfMissing: true,
      });
      const mcpText = mcpResponse.content[0]?.text ?? "";
      assert.equal(mcpResponse.isError, undefined);
      assert.match(mcpText, /## Layer: Domain/);
      assert.match(mcpText, /## Layer: Adapters/);
      assert.equal(await filesystemPathService.pathExists(diagramPath), true);

      await rm(diagramPath, { force: true });
      const archCommand = new ArchCommand(
        repository,
        new HttpArchitectureStudioLauncher(repository),
      );
      const exitCode = await archCommand.execute(["show", "--cwd", tempWorkspace]);
      assert.equal(exitCode, 0);
      assert.equal(await filesystemPathService.pathExists(diagramPath), true);
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("disambiguates role-folder labels with zero false-positive Fan-Out on xim own repo and enforces OWASP Origin/CSRF/URL/Path-Traversal guards", async () => {
    const packageRoot = path.resolve(import.meta.dirname, "..");
    const repository = new WorkspaceArchitectureRepository();
    const selfScanned = await repository.scanWorkspaceArchitecture(packageRoot);

    assert.ok(selfScanned.nodes.some((node) => node.label === "Domain Class"));
    assert.ok(selfScanned.nodes.some((node) => node.label === "Cli Class"));
    assert.equal(
      selfScanned.nodes.some((node) => node.label === "Class"),
      false,
    );
    assert.deepEqual(architectureAuditService.auditArchitectureBoundaries(selfScanned), []);

    const studioHtml = architectureStudioPageService.buildStudioHtmlPage(
      "docs/architecture.drawio",
    );
    assert.equal(studioHtml.includes('event.origin !== "https://embed.diagrams.net"'), true);
    assert.equal(studioHtml.includes('event.origin.includes("diagrams.net")'), false);
    assert.equal(studioHtml.includes(', "*")'), false);

    assert.throws(
      () => httpJsonService.openUrlInDefaultBrowser("file:///etc/passwd"),
      /Refusing to open non-HTTP/,
    );
    assert.throws(
      () => httpJsonService.openUrlInDefaultBrowser("http://127.0.0.1:8080&calc"),
      /Refusing to open non-HTTP/,
    );

    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-owasp-guard-"));
    try {
      const readEscape = await new ReadArchitectureTool(repository).execute({
        cwd: tempWorkspace,
        filePath: "../../outside.drawio",
      });
      assert.equal(readEscape.isError, true);
      assert.match(readEscape.content[0]?.text ?? "", /within workspace root/);

      const designEscape = await new DesignArchitectureTool(repository).execute({
        cwd: tempWorkspace,
        filePath: "../outside.drawio",
        title: "Escape",
        nodes: [{ id: "n1", label: "Core", kind: "domain" }],
      });
      assert.equal(designEscape.isError, true);
      assert.match(designEscape.content[0]?.text ?? "", /within workspace root/);

      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");
      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });
      try {
        const crossOriginClose = await fetch(`${session.studioUrl}/api/close`, {
          method: "POST",
          headers: { Origin: "https://evil.example" },
        });
        assert.equal(crossOriginClose.status, 403);

        const sameOriginAdd = await fetch(`${session.studioUrl}/api/nodes`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: session.studioUrl,
          },
          body: JSON.stringify({ tech: "redis" }),
        });
        assert.equal(sameOriginAdd.status, 200);
      } finally {
        await session.closeServer();
      }
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("enforces ASVS 5.0 nonce CSP, DNS-rebinding Host guard, Fetch Metadata, JSON Content-Type, path redaction, and WCAG/HIG studio UI", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-asvs-studio-"));
    try {
      const repository = new WorkspaceArchitectureRepository();
      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");

      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });

      const sendRawHttpRequest = (
        method: string,
        reqPath: string,
        headers: Record<string, string>,
      ): Promise<number> => {
        const parsedUrl = new URL(session.studioUrl);
        return new Promise((resolve, reject) => {
          const req = httpRequest(
            {
              hostname: parsedUrl.hostname,
              port: Number(parsedUrl.port),
              path: reqPath,
              method,
              headers,
            },
            (res) => {
              res.resume();
              resolve(res.statusCode ?? 0);
            },
          );
          req.on("error", reject);
          req.end();
        });
      };

      try {
        const pageResponse = await fetch(`${session.studioUrl}/`);
        assert.equal(pageResponse.status, 200);
        const cspHeader = pageResponse.headers.get("content-security-policy") ?? "";
        const nonceMatch = /'nonce-([A-Za-z0-9+/=]+)'/.exec(cspHeader);
        assert.ok(nonceMatch !== null, `Expected nonce in CSP header, got: ${cspHeader}`);
        const cspNonce = nonceMatch[1] ?? "";
        assert.match(cspHeader, /default-src 'none'/);
        assert.match(cspHeader, /frame-ancestors 'none'/);
        assert.match(cspHeader, /frame-src https:\/\/embed\.diagrams\.net/);
        assert.equal(pageResponse.headers.get("x-content-type-options"), "nosniff");
        assert.equal(pageResponse.headers.get("x-frame-options"), "DENY");
        assert.equal(pageResponse.headers.get("referrer-policy"), "no-referrer");
        assert.equal(pageResponse.headers.get("cross-origin-opener-policy"), "same-origin");
        assert.equal(pageResponse.headers.get("cross-origin-resource-policy"), "same-origin");

        const html = await pageResponse.text();
        assert.equal(html.includes(`<style nonce="${cspNonce}">`), true);
        assert.equal(html.includes(`<script nonce="${cspNonce}">`), true);
        assert.equal(html.includes('style="'), false);
        assert.equal(html.includes("event.source !== frame.contentWindow"), true);
        assert.equal(html.includes(":focus-visible"), true);
        assert.equal(html.includes('role="status"'), true);
        assert.equal(html.includes('aria-live="polite"'), true);
        assert.equal(html.includes('role="alert"'), true);
        assert.equal(html.includes("sandbox="), true);
        assert.equal(html.includes("prefers-reduced-motion"), true);

        const libResponse = await fetch(`${session.studioUrl}/api/library.xml`);
        assert.equal(libResponse.status, 200);
        assert.equal(libResponse.headers.get("access-control-allow-origin"), null);
        assert.equal(libResponse.headers.get("x-content-type-options"), "nosniff");

        const diagramResponse = await fetch(`${session.studioUrl}/api/diagram`);
        assert.equal(diagramResponse.status, 200);
        assert.equal(diagramResponse.headers.get("x-content-type-options"), "nosniff");
        const diagramPayload: unknown = await diagramResponse.json();
        assert.ok(filesystemPathService.isPlainRecord(diagramPayload));
        assert.equal(diagramPayload["filePath"], undefined);
        assert.equal(diagramPayload["displayPath"], "docs/architecture.drawio");

        const rebindStatus = await sendRawHttpRequest("GET", "/api/diagram", {
          Host: "evil.rebind.example:8080",
        });
        assert.equal(rebindStatus, 403);

        const crossSiteReadStatus = await sendRawHttpRequest("GET", "/api/diagram", {
          Host: new URL(session.studioUrl).host,
          "Sec-Fetch-Site": "cross-site",
        });
        assert.equal(crossSiteReadStatus, 403);

        const crossSiteCloseStatus = await sendRawHttpRequest("POST", "/api/close", {
          Host: new URL(session.studioUrl).host,
          "Sec-Fetch-Site": "cross-site",
        });
        assert.equal(crossSiteCloseStatus, 403);

        const nonJsonPut = await fetch(`${session.studioUrl}/api/diagram`, {
          method: "PUT",
          headers: { "Content-Type": "text/plain" },
          body: "xml=<mxfile/>",
        });
        assert.equal(nonJsonPut.status, 415);

        const nonJsonPost = await fetch(`${session.studioUrl}/api/nodes`, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: "tech=redis",
        });
        assert.equal(nonJsonPost.status, 415);
      } finally {
        await session.closeServer();
      }
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("renders and round-trips multi-tab draw.io XML for all 4 UML diagram types with Mermaid previews", () => {
    const spec: ArchitectureDiagramSpec = {
      title: "Steakhouse Platform",
      layers: [
        { id: "api", label: "HTTP API", kind: "api" },
        { id: "domain", label: "Domain Core", kind: "domain" },
      ],
      nodes: [
        { id: "orders-ctrl", label: "Orders Controller", layerId: "api", kind: "api" },
        { id: "order-core", label: "Order Core", layerId: "domain", kind: "domain" },
      ],
      edges: [{ from: "orders-ctrl", to: "order-core", label: "invokes" }],
      umlPages: [
        {
          diagramKind: "uml-class",
          id: "uml-class-core",
          title: "UML Class Diagram",
          classes: [
            {
              id: "order-repo",
              name: "OrderRepository",
              stereotype: "interface",
              methods: ["+ save(order: Order): Promise<void>"],
            },
            {
              id: "base-entity",
              name: "BaseEntity",
              stereotype: "abstract",
              attributes: ["# id: string"],
            },
            {
              id: "order",
              name: "Order",
              stereotype: "class",
              attributes: ["- total: number"],
              methods: ["+ confirm(): void"],
            },
            {
              id: "order-item",
              name: "OrderItem",
              stereotype: "value-object",
              attributes: ["+ sku: string", "+ qty: number"],
            },
            {
              id: "pg-order-repo",
              name: "PostgresOrderRepository",
              stereotype: "class",
              methods: ["+ save(order: Order): Promise<void>"],
            },
          ],
          relations: [
            { from: "order", to: "base-entity", kind: "extends" },
            { from: "pg-order-repo", to: "order-repo", kind: "implements" },
            { from: "order", to: "order-item", kind: "composition", multiplicity: "1..*" },
            { from: "pg-order-repo", to: "order", kind: "dependency", label: "persists" },
          ],
        },
        {
          diagramKind: "uml-sequence",
          id: "uml-seq-order",
          title: "UML Sequence: Place Order",
          participants: [
            { id: "customer", label: "Customer", kind: "actor" },
            { id: "ctrl", label: "OrdersController", kind: "participant" },
            { id: "svc", label: "PlaceOrderService", kind: "participant" },
            { id: "repo", label: "OrderRepository", kind: "database" },
          ],
          messages: [
            { from: "customer", to: "ctrl", label: "POST /orders", kind: "sync" },
            { from: "ctrl", to: "svc", label: "placeOrder(dto)", kind: "sync" },
            { from: "svc", to: "repo", label: "save(order)", kind: "async" },
            { from: "svc", to: "ctrl", label: "OrderReceipt", kind: "return" },
          ],
        },
        {
          diagramKind: "uml-use-case",
          id: "uml-uc-order",
          title: "UML Use Cases",
          systemName: "Steakhouse Ordering",
          actors: [
            { id: "guest", label: "Customer", side: "left" },
            { id: "bank", label: "Payment Gateway", side: "right" },
          ],
          useCases: [
            { id: "uc-order", label: "Place Order" },
            { id: "uc-pay", label: "Verify Payment" },
            { id: "uc-coupon", label: "Apply Coupon" },
          ],
          links: [
            { from: "guest", to: "uc-order", kind: "association" },
            { from: "uc-order", to: "uc-pay", kind: "include" },
            { from: "uc-coupon", to: "uc-order", kind: "extend" },
            { from: "uc-pay", to: "bank", kind: "association" },
          ],
        },
        {
          diagramKind: "uml-state",
          id: "uml-state-order",
          title: "UML State: Order Lifecycle",
          states: [
            { id: "st-start", label: "Start", kind: "initial" },
            { id: "st-draft", label: "Draft", kind: "state", description: "editing items" },
            { id: "st-check", label: "Payment Check", kind: "choice" },
            { id: "st-paid", label: "Paid", kind: "state" },
            { id: "st-cancelled", label: "Cancelled", kind: "state" },
            { id: "st-end", label: "End", kind: "final" },
          ],
          transitions: [
            { from: "st-start", to: "st-draft" },
            { from: "st-draft", to: "st-check", label: "submit()" },
            { from: "st-check", to: "st-paid", label: "[valid payment]" },
            { from: "st-check", to: "st-cancelled", label: "[declined]" },
            { from: "st-paid", to: "st-end" },
            { from: "st-cancelled", to: "st-end" },
          ],
        },
      ],
    };

    const xml = drawioXmlRendererService.renderDrawioXml(spec);
    const diagramMatches = xml.match(/<diagram\b/g) ?? [];
    assert.equal(diagramMatches.length, 5);
    assert.match(xml, /childLayout=stackLayout/);
    assert.match(xml, /dashed=1;endArrow=block;endFill=0/);
    assert.match(xml, /startArrow=diamondThin;startFill=1/);
    assert.match(xml, /shape=umlLifeline/);
    assert.match(xml, /shape=umlActor/);
    assert.match(xml, /shape=startState/);
    assert.match(xml, /shape=endState/);
    assert.equal(xml.includes("image=data:image/svg+xml;base64"), false);
    assert.deepEqual(
      umlEdgeOverlapAuditService.auditDrawioXmlUmlEdges("docs/architecture.drawio", xml),
      [],
    );

    const parsed = drawioXmlParserService.parseDrawioXml(xml);
    assert.equal(parsed.title, "Steakhouse Platform");
    assert.equal(parsed.layers.length, 2);
    assert.equal(parsed.nodes.length, 2);
    assert.equal(parsed.edges.length, 1);
    assert.equal(parsed.umlPages?.length, 4);

    const classPage = parsed.umlPages?.find((page) => page.diagramKind === "uml-class");
    assert.ok(classPage !== undefined && classPage.diagramKind === "uml-class");
    assert.equal(classPage.classes.length, 5);
    assert.equal(
      classPage.classes.find((item) => item.name === "OrderRepository")?.stereotype,
      "interface",
    );
    assert.ok(
      (classPage.classes.find((item) => item.name === "OrderRepository")?.methods ?? []).includes(
        "+ save(order: Order): Promise<void>",
      ),
    );
    assert.ok(
      (classPage.classes.find((item) => item.name === "Order")?.methods ?? []).some((method) =>
        method.includes("confirm()"),
      ),
    );
    assert.ok(classPage.relations?.some((rel) => rel.kind === "implements"));
    assert.ok(classPage.relations?.some((rel) => rel.kind === "extends"));
    assert.ok(classPage.relations?.some((rel) => rel.kind === "composition"));

    const sequencePage = parsed.umlPages?.find((page) => page.diagramKind === "uml-sequence");
    assert.ok(sequencePage !== undefined && sequencePage.diagramKind === "uml-sequence");
    assert.equal(sequencePage.participants.length, 4);
    assert.equal(sequencePage.messages.length, 4);
    assert.equal(sequencePage.messages[0]?.label, "POST /orders");
    assert.equal(sequencePage.messages[3]?.kind, "return");

    const useCasePage = parsed.umlPages?.find((page) => page.diagramKind === "uml-use-case");
    assert.ok(useCasePage !== undefined && useCasePage.diagramKind === "uml-use-case");
    assert.equal(useCasePage.systemName, "Steakhouse Ordering");
    assert.equal(useCasePage.actors.length, 2);
    assert.equal(useCasePage.useCases.length, 3);
    assert.ok(useCasePage.links?.some((link) => link.kind === "include"));
    assert.ok(useCasePage.links?.some((link) => link.kind === "extend"));

    const statePage = parsed.umlPages?.find((page) => page.diagramKind === "uml-state");
    assert.ok(statePage !== undefined && statePage.diagramKind === "uml-state");
    assert.equal(statePage.states.length, 6);
    assert.equal(statePage.transitions.length, 6);

    const summary = architectureAuditService.formatArchitectureSummary(parsed);
    assert.match(summary, /## UML Diagrams \(4 tab\(s\)\)/);
    assert.match(summary, /```mermaid\nclassDiagram/);
    assert.match(summary, /Promise~void~/);
    assert.match(summary, /```mermaid\nsequenceDiagram/);
    assert.match(summary, /```mermaid\nstateDiagram-v2/);
    assert.match(summary, /```mermaid\nflowchart LR/);
  });

  void it("auto-scans TypeScript classes/interfaces into UML Class Diagram tab and supports Studio UML palette + POST /api/uml-pages", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-uml-scan-"));
    try {
      await mkdir(path.join(tempWorkspace, "src", "domain"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "adapters"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "payment-gateway.ts"),
        [
          "export interface PaymentGateway {",
          "  charge(amount: number): Promise<boolean>;",
          "}",
          "export abstract class BaseHandler {",
          '  protected readonly version: string = "1";',
          "  public abstract handle(): void;",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "adapters", "checkout-service.ts"),
        [
          'import { BaseHandler, type PaymentGateway } from "../domain/payment-gateway.js";',
          "export class CheckoutService extends BaseHandler implements PaymentGateway {",
          "  private readonly gateway: PaymentGateway;",
          "  public constructor(gateway: PaymentGateway) {",
          "    super();",
          "    this.gateway = gateway;",
          "  }",
          "  public handle(): void {",
          "    void this.gateway;",
          "  }",
          "  public async charge(amount: number): Promise<boolean> {",
          "    return amount > 0;",
          "  }",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const scanned = await repository.scanWorkspaceArchitecture(tempWorkspace);
      assert.ok(scanned.umlPages !== undefined && scanned.umlPages.length >= 1);
      const scannedClassPage = scanned.umlPages.find((page) => page.diagramKind === "uml-class");
      assert.ok(scannedClassPage !== undefined && scannedClassPage.diagramKind === "uml-class");
      assert.ok(
        scannedClassPage.classes.some(
          (item) =>
            item.name === "PaymentGateway" &&
            item.stereotype === "interface" &&
            (item.methods ?? []).includes("+ charge(amount: number): Promise<boolean>"),
        ),
      );
      assert.ok(
        scannedClassPage.classes.some(
          (item) => item.name === "BaseHandler" && item.stereotype === "abstract",
        ),
      );
      assert.ok(scannedClassPage.classes.some((item) => item.name === "CheckoutService"));
      assert.ok(scannedClassPage.relations?.some((rel) => rel.kind === "extends"));
      assert.ok(scannedClassPage.relations?.some((rel) => rel.kind === "implements"));

      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");
      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });

      try {
        const html = await (await fetch(`${session.studioUrl}/`)).text();
        assert.match(html, /xim-uml;uml/);
        assert.match(html, /uml25/);
        assert.match(html, /id="umlSelect"/);
        assert.match(html, /id="addUmlBtn"/);
        assert.equal(html.includes('style="'), false);

        const badContentType = await fetch(`${session.studioUrl}/api/uml-pages`, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: "kind=uml-sequence",
        });
        assert.equal(badContentType.status, 415);

        const crossOrigin = await fetch(`${session.studioUrl}/api/uml-pages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://evil.example",
          },
          body: JSON.stringify({ kind: "uml-sequence" }),
        });
        assert.equal(crossOrigin.status, 403);

        const addUmlResp = await fetch(`${session.studioUrl}/api/uml-pages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: session.studioUrl,
          },
          body: JSON.stringify({ kind: "uml-sequence", title: "Checkout Flow" }),
        });
        assert.equal(addUmlResp.status, 200);
        const addUmlPayload: unknown = await addUmlResp.json();
        assert.ok(filesystemPathService.isPlainRecord(addUmlPayload));
        assert.equal(addUmlPayload["ok"], true);
        assert.equal(addUmlPayload["umlTabCount"], 2);

        const addTechResp = await fetch(`${session.studioUrl}/api/nodes`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: session.studioUrl,
          },
          body: JSON.stringify({ tech: "postgresql", label: "Payments DB" }),
        });
        assert.equal(addTechResp.status, 200);

        const persistedXml = await readFile(diagramPath, "utf8");
        const reParsed = drawioXmlParserService.parseDrawioXml(persistedXml);
        assert.equal(reParsed.umlPages?.length, 2);
      } finally {
        await session.closeServer();
      }
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("routes architecture and UML edges through obstacle-free corridors with topological ordering and distributed ports", async () => {
    interface ParsedBoxGeometry {
      readonly id: string;
      readonly parent: string;
      readonly style: string;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }

    interface ParsedEdgeGeometry {
      readonly id: string;
      readonly source: string;
      readonly target: string;
      readonly style: string;
      readonly waypoints: readonly { readonly x: number; readonly y: number }[];
    }

    const readNumericAttr = (fragment: string, name: string): number => {
      const match = new RegExp(`\\b${name}="(-?\\d+(?:\\.\\d+)?)"`).exec(fragment);
      return match !== null ? Number(match[1]) : 0;
    };

    const readStringAttr = (fragment: string, name: string): string => {
      const match = new RegExp(`\\b${name}="([^"]*)"`).exec(fragment);
      return match?.[1] ?? "";
    };

    const readStyleNumber = (style: string, key: string): number | null => {
      const prefix = `${key}=`;
      for (const part of style.split(";")) {
        if (part.startsWith(prefix)) {
          const parsed = Number(part.slice(prefix.length));
          return Number.isFinite(parsed) ? parsed : null;
        }
      }
      return null;
    };

    const extractDiagramGeometry = (
      diagramInnerXml: string,
    ): {
      readonly boxesById: ReadonlyMap<string, ParsedBoxGeometry>;
      readonly edges: readonly ParsedEdgeGeometry[];
    } => {
      const rawBoxes = new Map<string, ParsedBoxGeometry>();
      const edges: ParsedEdgeGeometry[] = [];
      const cellBlockPattern = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/g;
      let cellMatch: RegExpExecArray | null = cellBlockPattern.exec(diagramInnerXml);
      while (cellMatch !== null) {
        const attrs = cellMatch[1] ?? "";
        const body = cellMatch[2] ?? "";
        const id = readStringAttr(attrs, "id");
        const style = readStringAttr(attrs, "style");
        const parent = readStringAttr(attrs, "parent");
        const isVertex = readStringAttr(attrs, "vertex") === "1";
        const isEdge = readStringAttr(attrs, "edge") === "1";

        if (isVertex && id !== "0" && id !== "1") {
          const geomMatch = /<mxGeometry\b([^>]*?)(?:\/>|>)/.exec(body);
          const geomAttrs = geomMatch?.[1] ?? "";
          rawBoxes.set(id, {
            id,
            parent,
            style,
            x: readNumericAttr(geomAttrs, "x"),
            y: readNumericAttr(geomAttrs, "y"),
            width: readNumericAttr(geomAttrs, "width"),
            height: readNumericAttr(geomAttrs, "height"),
          });
        } else if (isEdge) {
          const waypoints: { readonly x: number; readonly y: number }[] = [];
          const pointsBlockMatch = /<Array\s+as="points">([\s\S]*?)<\/Array>/.exec(body);
          const pointsBody = pointsBlockMatch?.[1] ?? "";
          const pointPattern = /<mxPoint\b([^>]*?)\/>/g;
          let ptMatch: RegExpExecArray | null = pointPattern.exec(pointsBody);
          while (ptMatch !== null) {
            const ptAttrs = ptMatch[1] ?? "";
            waypoints.push({
              x: readNumericAttr(ptAttrs, "x"),
              y: readNumericAttr(ptAttrs, "y"),
            });
            ptMatch = pointPattern.exec(pointsBody);
          }
          edges.push({
            id,
            source: readStringAttr(attrs, "source"),
            target: readStringAttr(attrs, "target"),
            style,
            waypoints,
          });
        }
        cellMatch = cellBlockPattern.exec(diagramInnerXml);
      }

      const boxesById = new Map<string, ParsedBoxGeometry>();
      for (const box of rawBoxes.values()) {
        const parentBox = rawBoxes.get(box.parent);
        const absX = parentBox !== undefined ? parentBox.x + box.x : box.x;
        const absY = parentBox !== undefined ? parentBox.y + box.y : box.y;
        boxesById.set(box.id, {
          id: box.id,
          parent: box.parent,
          style: box.style,
          x: absX,
          y: absY,
          width: box.width,
          height: box.height,
        });
      }
      return { boxesById, edges };
    };

    const segmentIntersectsInterior = (
      p1: { readonly x: number; readonly y: number },
      p2: { readonly x: number; readonly y: number },
      box: ParsedBoxGeometry,
    ): boolean => {
      const margin = 2;
      const left = box.x + margin;
      const right = box.x + box.width - margin;
      const top = box.y + margin;
      const bottom = box.y + box.height - margin;
      if (left >= right || top >= bottom) {
        return false;
      }
      const isVertical = Math.abs(p1.x - p2.x) < 0.05;
      if (isVertical) {
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);
        return p1.x > left && p1.x < right && maxY > top && minY < bottom;
      }
      const minX = Math.min(p1.x, p2.x);
      const maxX = Math.max(p1.x, p2.x);
      return p1.y > top && p1.y < bottom && maxX > left && minX < right;
    };

    const assertZeroBoxIntersections = (
      diagramInnerXml: string,
      isObstacleBox: (box: ParsedBoxGeometry) => boolean,
    ): {
      readonly boxesById: ReadonlyMap<string, ParsedBoxGeometry>;
      readonly edges: readonly ParsedEdgeGeometry[];
    } => {
      const { boxesById, edges } = extractDiagramGeometry(diagramInnerXml);
      const obstacles = [...boxesById.values()].filter(isObstacleBox);

      for (const edge of edges) {
        const src = boxesById.get(edge.source);
        const tgt = boxesById.get(edge.target);
        assert.ok(src !== undefined && tgt !== undefined, `Missing endpoint for ${edge.id}`);
        const exitX = readStyleNumber(edge.style, "exitX");
        const exitY = readStyleNumber(edge.style, "exitY");
        const entryX = readStyleNumber(edge.style, "entryX");
        const entryY = readStyleNumber(edge.style, "entryY");
        assert.ok(
          exitX !== null && exitY !== null && entryX !== null && entryY !== null,
          `Expected explicit port coordinates on ${edge.id}, got style: ${edge.style}`,
        );

        const polyline = [
          { x: src.x + exitX * src.width, y: src.y + exitY * src.height },
          ...edge.waypoints,
          { x: tgt.x + entryX * tgt.width, y: tgt.y + entryY * tgt.height },
        ];

        for (let idx = 0; idx < polyline.length - 1; idx += 1) {
          const p1 = polyline[idx];
          const p2 = polyline[idx + 1];
          assert.ok(p1 !== undefined && p2 !== undefined);
          const isAxisAligned = Math.abs(p1.x - p2.x) < 0.05 || Math.abs(p1.y - p2.y) < 0.05;
          assert.equal(
            isAxisAligned,
            true,
            `Non-orthogonal segment on ${edge.id}: (${p1.x},${p1.y}) -> (${p2.x},${p2.y})`,
          );
          for (const obstacle of obstacles) {
            if (obstacle.id === edge.source || obstacle.id === edge.target) {
              continue;
            }
            assert.equal(
              segmentIntersectsInterior(p1, p2, obstacle),
              false,
              `Edge ${edge.id} (${edge.source} -> ${edge.target}) intersects box ${obstacle.id}`,
            );
          }
        }
      }

      return { boxesById, edges };
    };

    const syntheticSpec: ArchitectureDiagramSpec = {
      title: "Routing Stress Test",
      layers: [
        { id: "l0", label: "Entry", kind: "api" },
        { id: "l1", label: "Middle", kind: "adapter" },
        { id: "l2", label: "Core", kind: "domain" },
      ],
      nodes: [
        { id: "a0", label: "A0", layerId: "l0", kind: "api" },
        { id: "a1", label: "A1", layerId: "l0", kind: "api" },
        { id: "a2", label: "A2", layerId: "l0", kind: "api" },
        { id: "a3", label: "A3", layerId: "l0", kind: "api" },
        { id: "b0", label: "B0", layerId: "l1", kind: "adapter" },
        { id: "b1", label: "B1", layerId: "l1", kind: "adapter" },
        { id: "c0", label: "C0", layerId: "l2", kind: "domain" },
        { id: "c1", label: "C1", layerId: "l2", kind: "domain" },
      ],
      edges: [
        { from: "a0", to: "a1" },
        { from: "a0", to: "a2" },
        { from: "a3", to: "a0" },
        { from: "a0", to: "c0" },
        { from: "a1", to: "c0" },
        { from: "a2", to: "c0" },
        { from: "b0", to: "c0" },
        { from: "b1", to: "c1" },
      ],
    };

    const syntheticXml = drawioXmlRendererService.renderDrawioXml(syntheticSpec);
    const { edges: syntheticEdges } = assertZeroBoxIntersections(
      syntheticXml,
      (box) => !box.style.includes("swimlane"),
    );
    const incomingToC0 = syntheticEdges
      .filter((edge) => edge.target === "node-c0")
      .map((edge) => readStyleNumber(edge.style, "entryX"));
    assert.ok(
      new Set(incomingToC0).size >= 3,
      "Expected distributed entryX ports on fan-in target",
    );

    const packageRoot = path.resolve(import.meta.dirname, "..");
    const repository = new WorkspaceArchitectureRepository();
    const selfScanned = await repository.scanWorkspaceArchitecture(packageRoot);

    const layerOrder = selfScanned.layers.map((layer) => layer.id);
    const domainLayerIndex = layerOrder.indexOf("domain");
    assert.ok(domainLayerIndex > layerOrder.indexOf("cli"));
    assert.ok(domainLayerIndex > layerOrder.indexOf("mcp"));
    assert.ok(domainLayerIndex > layerOrder.indexOf("adapters"));

    const selfXml = drawioXmlRendererService.renderDrawioXml(selfScanned);
    const tabPattern = /<diagram\b[^>]*>([\s\S]*?)<\/diagram>/g;
    const tabs: string[] = [];
    let tabMatch: RegExpExecArray | null = tabPattern.exec(selfXml);
    while (tabMatch !== null) {
      tabs.push(tabMatch[1] ?? "");
      tabMatch = tabPattern.exec(selfXml);
    }
    assert.ok(
      tabs.length >= 3,
      `Expected Architecture tab + multiple focused UML sub-domain tabs, got ${tabs.length}`,
    );

    const archTabResult = assertZeroBoxIntersections(
      tabs[0] ?? "",
      (box) => !box.style.includes("swimlane"),
    );
    for (const edge of archTabResult.edges) {
      const srcBox = archTabResult.boxesById.get(edge.source);
      const tgtBox = archTabResult.boxesById.get(edge.target);
      assert.ok(srcBox !== undefined && tgtBox !== undefined);
      if (srcBox.parent !== tgtBox.parent) {
        assert.ok(
          srcBox.y < tgtBox.y,
          `Expected downward cross-layer arrow on ${edge.source} -> ${edge.target}`,
        );
      }
    }

    const umlClassPages = (selfScanned.umlPages ?? []).filter(
      (page) => page.diagramKind === "uml-class",
    );
    assert.ok(
      umlClassPages.length >= 2,
      `Expected >= 2 focused UML tabs, got ${umlClassPages.length}`,
    );
    let totalUmlRelations = 0;
    for (const page of umlClassPages) {
      assert.ok(
        page.classes.length <= 8,
        `Expected <= 8 classes in focused tab '${page.title}', got ${page.classes.length}`,
      );
      totalUmlRelations += page.relations?.length ?? 0;
    }
    assert.ok(
      totalUmlRelations >= 12,
      `Expected >= 12 total connected UML relations across tabs, got ${totalUmlRelations}`,
    );

    let hasHorizontalSidePort = false;
    for (let tabIdx = 1; tabIdx < tabs.length; tabIdx += 1) {
      const umlXml = tabs[tabIdx] ?? "";
      assert.match(umlXml, /rounded=1;arcSize=8;/);
      assert.match(umlXml, /fontFamily=Courier New;/);
      assert.match(umlXml, /strokeColor=#1E293B;/);
      const umlTabResult = assertZeroBoxIntersections(umlXml, (box) =>
        box.style.includes("ximUml=class"),
      );
      for (const edge of umlTabResult.edges) {
        const exitX = readStyleNumber(edge.style, "exitX");
        const entryX = readStyleNumber(edge.style, "entryX");
        if ((exitX === 0 || exitX === 1) && (entryX === 0 || entryX === 1)) {
          hasHorizontalSidePort = true;
        }
      }
    }
    assert.equal(hasHorizontalSidePort, true, "Expected left-to-right side-port step connectors");
  });

  void it("supports hybrid Mermaid direction-LR ARCHITECTURE.md export in CLI and dual-view xim arch studio", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-hybrid-arch-"));
    try {
      await mkdir(path.join(tempWorkspace, "src", "domain"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "adapters"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "account.ts"),
        [
          "export interface AccountRepository {",
          "  save(account: Account): Promise<void>;",
          "}",
          "export class Account {",
          "  public readonly id: string = '';",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "adapters", "sql-account-repo.ts"),
        [
          'import { Account, type AccountRepository } from "../domain/account.js";',
          "export class SqlAccountRepository implements AccountRepository {",
          "  private readonly accounts: Account[] = [];",
          "  public async save(account: Account): Promise<void> {",
          "    this.accounts.push(account);",
          "  }",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const studioLauncher = new HttpArchitectureStudioLauncher(repository);
      const archCommand = new ArchCommand(repository, studioLauncher);

      const exitCode = await archCommand.execute(["mermaid", "--cwd", tempWorkspace]);
      assert.equal(exitCode, 0);

      const markdownPath = path.join(tempWorkspace, "docs", "ARCHITECTURE.md");
      const exportedMd = await readFile(markdownPath, "utf8");
      assert.match(exportedMd, /## System Layer Overview/);
      assert.match(exportedMd, /```mermaid\nflowchart TB/);
      assert.match(exportedMd, /```mermaid\nclassDiagram\n {2}direction LR/);

      const diagramPath = path.join(tempWorkspace, "docs", "architecture.drawio");
      const session = await studioLauncher.launchStudio({
        diagramFilePath: diagramPath,
        workspaceRoot: tempWorkspace,
        shouldOpenBrowser: false,
        shouldWaitUntilClosed: false,
      });

      try {
        const html = await (await fetch(`${session.studioUrl}/`)).text();
        assert.match(html, /id="drawioViewBtn"/);
        assert.match(html, /id="mermaidViewBtn"/);
        assert.match(html, /id="exportMdBtn"/);
        assert.match(html, /id="mermaidPanel"/);
        assert.equal(html.includes('style="'), false);

        const mermaidResp = await fetch(`${session.studioUrl}/api/mermaid`);
        assert.equal(mermaidResp.status, 200);
        const mermaidPayload: unknown = await mermaidResp.json();
        assert.ok(filesystemPathService.isPlainRecord(mermaidPayload));
        assert.equal(mermaidPayload["filePath"], undefined);
        assert.equal(typeof mermaidPayload["markdown"], "string");
        assert.match(String(mermaidPayload["markdown"]), /direction LR/);
        const payloadTabs = mermaidPayload["tabs"];
        assert.ok(Array.isArray(payloadTabs) && payloadTabs.length >= 2);
        const firstTab: unknown = payloadTabs[0];
        assert.ok(filesystemPathService.isPlainRecord(firstTab));
        assert.match(String(firstTab["svgDataUri"]), /^data:image\/svg\+xml/);

        const crossOriginExport = await fetch(`${session.studioUrl}/api/export-markdown`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://evil.example",
          },
          body: "{}",
        });
        assert.equal(crossOriginExport.status, 403);

        const exportResp = await fetch(`${session.studioUrl}/api/export-markdown`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: session.studioUrl,
          },
          body: "{}",
        });
        assert.equal(exportResp.status, 200);
        const exportPayload: unknown = await exportResp.json();
        assert.ok(filesystemPathService.isPlainRecord(exportPayload));
        assert.equal(exportPayload["ok"], true);
        assert.equal(exportPayload["filePath"], undefined);
        assert.equal(exportPayload["displayPath"], "docs/ARCHITECTURE.md");
      } finally {
        await session.closeServer();
      }
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("applies enterprise UML Class Diagram pragmatism: Go struct composition/implicit interfaces, boilerplate stripping, return-type literal safety, and presentation template capping", async () => {
    const tsWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-uml-enterprise-ts-"));
    const goWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-uml-enterprise-go-"));
    try {
      await mkdir(path.join(tsWorkspace, "src", "domain"), { recursive: true });
      await mkdir(path.join(tsWorkspace, "src", "adapters"), { recursive: true });
      await mkdir(path.join(tsWorkspace, "src", "presentation"), { recursive: true });
      await writeFile(
        path.join(tsWorkspace, "src", "domain", "order.ts"),
        [
          "export interface PricingStrategy {",
          "  calculate(order: Order): Promise<{ readonly isOk: true; readonly total: number } | { readonly isOk: false }>;",
          "}",
          "export class Order {",
          "  private readonly items: string[] = [];",
          "  public getItems(): readonly string[] {",
          "    return this.items;",
          "  }",
          "  public setDiscount(code: string): void {",
          "    void code;",
          "  }",
          "  public confirm(): void {",
          "    this.recalculateInternal();",
          "  }",
          "  private recalculateInternal(): void {}",
          "}",
          "export class OrderPayloadDto {",
          '  public readonly rawId: string = "";',
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tsWorkspace, "src", "adapters", "vip-pricing.ts"),
        [
          'import { Order, type PricingStrategy } from "../domain/order.js";',
          "export class VipPricingStrategy implements PricingStrategy {",
          '  public readonly mode = "vip" as const;',
          "  public async calculate(order: Order): Promise<{ readonly isOk: true; readonly total: number } | { readonly isOk: false }> {",
          "    order.confirm();",
          "    return { isOk: true, total: 100 };",
          "  }",
          "  private logDebug(): void {}",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tsWorkspace, "src", "presentation", "screens.ts"),
        [
          "export class LoginViewModel { public submit(): void {} }",
          "export class SignupViewModel { public submit(): void {} }",
          "export class ProfileViewModel { public submit(): void {} }",
          "export class SettingsViewModel { public submit(): void {} }",
          "",
        ].join("\n"),
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const tsScanned = await repository.scanWorkspaceArchitecture(tsWorkspace);
      const tsClasses = (tsScanned.umlPages ?? [])
        .filter((page) => page.diagramKind === "uml-class")
        .flatMap((page) => page.classes);

      const orderClass = tsClasses.find((cls) => cls.name === "Order");
      const pricingInterface = tsClasses.find((cls) => cls.name === "PricingStrategy");
      const vipStrategy = tsClasses.find((cls) => cls.name === "VipPricingStrategy");
      assert.ok(orderClass !== undefined);
      assert.ok(pricingInterface !== undefined);
      assert.ok(vipStrategy !== undefined);
      assert.equal(
        tsClasses.some((cls) => cls.name === "OrderPayloadDto"),
        false,
      );
      assert.ok((orderClass.methods ?? []).includes("+ confirm()"));
      assert.equal(
        (orderClass.methods ?? []).some(
          (method) =>
            method.includes("getItems") ||
            method.includes("setDiscount") ||
            method.includes("recalculateInternal"),
        ),
        false,
      );
      assert.ok((vipStrategy.methods ?? []).includes("+ calculate(order: Order)"));
      assert.equal(
        [...(vipStrategy.attributes ?? []), ...(vipStrategy.methods ?? [])].some(
          (member) =>
            member.includes("isOk") || member.includes("as const") || member.includes("logDebug"),
        ),
        false,
      );
      const viewModelCount = tsClasses.filter((cls) => cls.name.endsWith("ViewModel")).length;
      assert.equal(viewModelCount, 1);

      await mkdir(path.join(goWorkspace, "internal", "domain"), { recursive: true });
      await mkdir(path.join(goWorkspace, "internal", "adapters"), { recursive: true });
      await writeFile(
        path.join(goWorkspace, "internal", "domain", "order.go"),
        [
          "package domain",
          "",
          "type AuditMeta struct {",
          "  CreatedBy string",
          "}",
          "",
          "type OrderItem struct {",
          "  SKU string",
          "}",
          "",
          "type Order struct {",
          "  AuditMeta",
          "  Items []OrderItem",
          "}",
          "",
          "type OrderRepository interface {",
          "  Save(order Order) error",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(goWorkspace, "internal", "adapters", "postgres_store.go"),
        [
          "package adapters",
          "",
          "type PostgresOrderStore struct {}",
          "",
          "func (s *PostgresOrderStore) Save(order Order) error {",
          "  return nil",
          "}",
          "",
          "func (s *PostgresOrderStore) buildQuery() string {",
          '  return ""',
          "}",
          "",
        ].join("\n"),
        "utf8",
      );

      const goScanned = await repository.scanWorkspaceArchitecture(goWorkspace);
      const goPages = (goScanned.umlPages ?? []).filter((page) => page.diagramKind === "uml-class");
      const goClasses = goPages.flatMap((page) => page.classes);
      const goRelations = goPages.flatMap((page) => page.relations ?? []);

      assert.ok(goClasses.some((cls) => cls.name === "Order"));
      assert.ok(goClasses.some((cls) => cls.name === "AuditMeta"));
      assert.ok(goClasses.some((cls) => cls.name === "OrderItem"));
      assert.ok(
        goClasses.some((cls) => cls.name === "OrderRepository" && cls.stereotype === "interface"),
      );
      const pgStore = goClasses.find((cls) => cls.name === "PostgresOrderStore");
      assert.ok(pgStore !== undefined);
      assert.ok((pgStore.methods ?? []).includes("+ Save(order: Order): error"));
      assert.equal(
        (pgStore.methods ?? []).some((method) => method.includes("buildQuery")),
        false,
      );
      assert.ok(
        goRelations.some(
          (rel) => rel.from === "order" && rel.to === "audit-meta" && rel.kind === "composition",
        ),
      );
      assert.ok(
        goRelations.some(
          (rel) =>
            rel.from === "order" &&
            rel.to === "order-item" &&
            rel.kind === "aggregation" &&
            rel.multiplicity === "1..*",
        ),
      );
      assert.ok(
        goRelations.some(
          (rel) =>
            rel.from === "postgres-order-store" &&
            rel.to === "order-repository" &&
            rel.kind === "implements",
        ),
      );
    } finally {
      await rm(tsWorkspace, { recursive: true, force: true });
      await rm(goWorkspace, { recursive: true, force: true });
    }
  });

  void it("separates behavioral port interfaces and concrete adapters/services from TypeScript data-model interfaces and captures singleton service dependencies", async () => {
    const tempWorkspace = await mkdtemp(path.join(os.tmpdir(), "xim-uml-behavioral-"));
    try {
      await mkdir(path.join(tempWorkspace, "src", "domain", "model"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "domain", "repository"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "domain", "class"), { recursive: true });
      await mkdir(path.join(tempWorkspace, "src", "adapters", "class"), { recursive: true });
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "model", "order-record.ts"),
        [
          'export const ORDER_STATUSES = ["draft", "paid", "shipped"] as const;',
          "export type OrderStatus = (typeof ORDER_STATUSES)[number];",
          'export type PaymentTier = "standard" | "vip";',
          "export interface OrderSummaryRecord {",
          "  readonly id: string;",
          "}",
          "export interface OrderDetailRecord extends OrderSummaryRecord {",
          "  readonly total: number;",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "repository", "order-repository.ts"),
        [
          'import type { OrderStatus, PaymentTier } from "../model/order-record.js";',
          "export interface OrderRepository {",
          "  save(id: string, status: OrderStatus, tier: PaymentTier): Promise<void>;",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "class", "pricing-service.ts"),
        [
          "class PricingService {",
          "  public compute(amount: number): number {",
          "    return amount;",
          "  }",
          "}",
          "export const pricingService = new PricingService();",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "domain", "class", "checkout-workflow-service.ts"),
        [
          'import { pricingService } from "./pricing-service.js";',
          "class CheckoutWorkflowService {",
          "  public run(amount: number): number {",
          "    return pricingService.compute(amount);",
          "  }",
          "}",
          "export const checkoutWorkflowService = new CheckoutWorkflowService();",
          "",
        ].join("\n"),
        "utf8",
      );
      await writeFile(
        path.join(tempWorkspace, "src", "adapters", "class", "postgres-order-repository.ts"),
        [
          'import type { OrderRepository } from "../../domain/repository/order-repository.js";',
          "export class PostgresOrderRepository implements OrderRepository {",
          "  public async save(id: string): Promise<void> {",
          "    void id;",
          "  }",
          "}",
          "",
        ].join("\n"),
        "utf8",
      );

      const repository = new WorkspaceArchitectureRepository();
      const scanned = await repository.scanWorkspaceArchitecture(tempWorkspace);
      const scannedPages = (scanned.umlPages ?? []).filter(
        (page) => page.diagramKind === "uml-class",
      );
      const scannedClasses = scannedPages.flatMap((page) => page.classes);
      const scannedRelations = scannedPages.flatMap((page) => page.relations ?? []);

      assert.ok(
        scannedClasses.some(
          (cls) => cls.name === "OrderRepository" && cls.stereotype === "interface",
        ),
      );
      assert.ok(
        scannedRelations.some(
          (rel) =>
            rel.from === "postgres-order-repository" &&
            rel.to === "order-repository" &&
            rel.kind === "implements",
        ),
      );
      assert.ok(
        scannedClasses.some((cls) => cls.name === "PricingService" && cls.stereotype === "service"),
      );
      assert.ok(
        scannedClasses.some(
          (cls) => cls.name === "CheckoutWorkflowService" && cls.stereotype === "service",
        ),
      );
      assert.ok(
        scannedRelations.some(
          (rel) =>
            rel.from === "checkout-workflow-service" &&
            rel.to === "pricing-service" &&
            rel.kind === "dependency",
        ),
      );
      const summaryRecord = scannedClasses.find((cls) => cls.name === "OrderSummaryRecord");
      if (summaryRecord !== undefined) {
        assert.equal(summaryRecord.stereotype, "value-object");
      }
      assert.ok(
        scannedClasses.some(
          (cls) =>
            cls.name === "OrderStatus" &&
            cls.stereotype === "enum" &&
            (cls.attributes ?? []).includes("+ paid"),
        ),
      );
      assert.ok(
        scannedClasses.some(
          (cls) =>
            cls.name === "PaymentTier" &&
            cls.stereotype === "enum" &&
            (cls.attributes ?? []).includes("+ vip"),
        ),
      );

      const packageRoot = path.resolve(import.meta.dirname, "..");
      const selfScanned = await repository.scanWorkspaceArchitecture(packageRoot);
      const selfPages = (selfScanned.umlPages ?? []).filter(
        (page) => page.diagramKind === "uml-class",
      );
      const selfClasses = selfPages.flatMap((page) => page.classes);
      const selfRelations = selfPages.flatMap((page) => page.relations ?? []);

      assert.equal(
        selfRelations.some((rel) => rel.kind === "implements"),
        true,
        "Expected concrete adapters implementing behavioral ports in xim self-scan",
      );
      assert.equal(
        selfClasses.some((cls) => cls.stereotype === "enum"),
        true,
        "Expected TypeScript union/as-const enum types in xim UML Class Diagrams",
      );
      assert.equal(
        selfClasses.some(
          (cls) =>
            cls.name === "GitCommitGateway" ||
            cls.name === "GitMergeGateway" ||
            cls.name === "GitWorktreeGateway",
        ),
        false,
        "Expected consolidated GitWorkflowGateway without redundant sub-interfaces",
      );
      const concreteCount = selfClasses.filter(
        (cls) => cls.stereotype !== "interface" && cls.stereotype !== "value-object",
      ).length;
      assert.ok(
        concreteCount >= 8,
        `Expected >= 8 concrete classes/services in xim self-scan, got ${concreteCount}`,
      );
      assert.equal(
        selfClasses.some((cls) => cls.name === "AlleyBounds" || cls.name === "CorridorBounds"),
        false,
        "Expected internal layout data shapes to not hijack xim UML Class Diagrams",
      );
      const selfXml = drawioXmlRendererService.renderDrawioXml(selfScanned);
      assert.deepEqual(
        umlEdgeOverlapAuditService.auditDrawioXmlUmlEdges("docs/architecture.drawio", selfXml),
        [],
        "Expected zero overlapping or crossing UML connector lines across xim self-scanned UML tabs",
      );
    } finally {
      await rm(tempWorkspace, { recursive: true, force: true });
    }
  });

  void it("supports Draw.io UML 2.5 native shapes (mxgraph.uml25 / single-cell HTML <hr> classifiers / «enumeration» / italic abstract) and cohesive per-subdomain UML 2.5 tabs with typed signatures", async () => {
    const nativeUml25Xml = [
      '<mxfile host="drawio" modified="2026-01-01T00:00:00.000Z" agent="draw.io" version="24.0.0">',
      '  <diagram id="uml25-custom" name="UML 2.5 Custom">',
      '    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" page="1" pageScale="1" pageWidth="960" pageHeight="600">',
      "      <root>",
      '        <mxCell id="0" />',
      '        <mxCell id="1" parent="0" />',
      '        <mxCell id="u1" value="&lt;p&gt;&amp;laquo;interface&amp;raquo;&lt;br&gt;&lt;b&gt;PaymentPort&lt;/b&gt;&lt;/p&gt;&lt;hr/&gt;&lt;p&gt;&lt;/p&gt;&lt;hr/&gt;&lt;p&gt;+ pay(amount: number): boolean&lt;/p&gt;" style="verticalAlign=top;align=left;overflow=fill;html=1;" vertex="1" parent="1"><mxGeometry x="40" y="40" width="240" height="120" as="geometry" /></mxCell>',
      '        <mxCell id="u2" value="&lt;p&gt;&amp;lt;&amp;lt;enumeration&amp;gt;&amp;gt;&lt;br&gt;&lt;b&gt;Currency&lt;/b&gt;&lt;/p&gt;&lt;hr/&gt;&lt;p&gt;+ THB&lt;br&gt;+ USD&lt;/p&gt;" style="verticalAlign=top;align=left;overflow=fill;html=1;" vertex="1" parent="1"><mxGeometry x="340" y="40" width="200" height="100" as="geometry" /></mxCell>',
      '        <mxCell id="u3" value="&lt;i&gt;&lt;b&gt;BaseGateway&lt;/b&gt;&lt;/i&gt;" style="shape=mxgraph.uml25.classifier;html=1;" vertex="1" parent="1"><mxGeometry x="40" y="220" width="220" height="80" as="geometry" /></mxCell>',
      "      </root>",
      "    </mxGraphModel>",
      "  </diagram>",
      "</mxfile>",
      "",
    ].join("\n");

    const parsedUml25 = drawioXmlParserService.parseDrawioXml(nativeUml25Xml);
    const customTab = parsedUml25.umlPages?.find((page) => page.diagramKind === "uml-class");
    assert.ok(customTab !== undefined && customTab.diagramKind === "uml-class");

    const paymentPort = customTab.classes.find((cls) => cls.name === "PaymentPort");
    assert.ok(paymentPort !== undefined);
    assert.equal(paymentPort.stereotype, "interface");
    assert.deepEqual(paymentPort.methods, ["+ pay(amount: number): boolean"]);

    const currencyEnum = customTab.classes.find((cls) => cls.name === "Currency");
    assert.ok(currencyEnum !== undefined);
    assert.equal(currencyEnum.stereotype, "enum");
    assert.deepEqual(currencyEnum.attributes, ["+ THB", "+ USD"]);

    const baseGateway = customTab.classes.find((cls) => cls.name === "BaseGateway");
    assert.ok(baseGateway !== undefined);
    assert.equal(baseGateway.stereotype, "abstract");

    const packageRoot = path.resolve(import.meta.dirname, "..");
    const repository = new WorkspaceArchitectureRepository();
    const selfScanned = await repository.scanWorkspaceArchitecture(packageRoot);
    const selfClassPages = (selfScanned.umlPages ?? []).filter(
      (page) => page.diagramKind === "uml-class",
    );
    const allMethods = selfClassPages.flatMap((page) =>
      page.classes.flatMap((cls) => cls.methods ?? []),
    );
    assert.equal(
      allMethods.some((method) => /\([^)]+:\s*[^)]+\):\s*[A-Za-z]/.test(method)),
      true,
      "Expected UML 2.5 typed method signatures with parameter types and return types",
    );

    for (const page of selfClassPages) {
      const names = new Set(page.classes.map((cls) => cls.name));
      assert.equal(
        names.has("ArchitectureRepository") && names.has("GitWorkflowGateway"),
        false,
        `Expected cohesive per-subdomain UML tabs without mixing ArchitectureRepository and GitWorkflowGateway in '${page.title}'`,
      );
    }

    assert.equal(
      selfClassPages.some((page) => page.classes.some((cls) => cls.stereotype === "service")),
      true,
      "Expected domain <<service>> collaborators in xim UML 2.5 tabs",
    );

    const selfXml = drawioXmlRendererService.renderDrawioXml(selfScanned);
    assert.equal(selfXml.includes("«enumeration»"), true);
    assert.deepEqual(
      umlEdgeOverlapAuditService.auditDrawioXmlUmlEdges("docs/architecture.drawio", selfXml),
      [],
      "Expected zero overlapping or crossing UML 2.5 connector lines across xim self-scanned tabs",
    );
  });
});
