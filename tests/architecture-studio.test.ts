import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { isPlainRecord } from "../src/adapters/filesystem-path.js";
import { HttpArchitectureStudioLauncher } from "../src/adapters/http-architecture.studio.js";
import { WorkspaceArchitectureRepository } from "../src/adapters/workspace-architecture.repository.js";
import { ArchCommand } from "../src/cli/commands/arch.command.js";
import {
  auditArchitectureBoundaries,
  parseDrawioXml,
  renderDrawioXml,
  type ArchitectureDiagramSpec,
} from "../src/domain/architecture-diagram.js";
import { DesignArchitectureTool } from "../src/mcp/tools/design-architecture.tool.js";
import { ReadArchitectureTool } from "../src/mcp/tools/read-architecture.tool.js";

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

    const xml = renderDrawioXml(spec);
    assert.match(xml, /<mxfile/);
    assert.match(xml, /Orders &amp; Billing/);
    assert.match(xml, /Order &amp; Pricing/);

    const parsed = parseDrawioXml(xml);
    assert.equal(parsed.title, "Orders & Billing");
    assert.equal(parsed.layers.length, 3);
    assert.equal(parsed.nodes.length, 3);
    assert.equal(parsed.edges.length, 2);

    const warnings = auditArchitectureBoundaries(parsed);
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

    const parsed = parseDrawioXml(humanEditedXml);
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
        assert.ok(isPlainRecord(getDiagramPayload));
        assert.equal(typeof getDiagramPayload["xml"], "string");
        const initialXml = String(getDiagramPayload["xml"]);
        assert.match(initialXml, /Order Repo/);

        const revisedXml = renderDrawioXml({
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
        assert.ok(isPlainRecord(putPayload));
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
});
