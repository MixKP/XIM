import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import {
  appendTechNodeToDiagram,
  auditArchitectureBoundaries,
  buildDrawioCustomLibraryEntries,
  parseDrawioXml,
  renderDrawioCustomLibraryXml,
  renderDrawioXml,
  type ArchitectureRepository,
  type ArchitectureStudioLauncher,
  type ArchitectureStudioSessionOutcome,
  type LaunchArchitectureStudioRequest,
} from "../domain/architecture-diagram.js";
import {
  listArchitectureTechVisuals,
  normalizeTechSlug,
} from "../domain/architecture-tech-icons.js";
import { isPlainRecord } from "./filesystem-path.js";

const MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024;

function readJsonBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    request.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        reject(new Error("Diagram payload exceeds 2 MB limit."));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      try {
        const rawText = Buffer.concat(chunks).toString("utf8");
        resolve(rawText.length > 0 ? JSON.parse(rawText) : {});
      } catch (error: unknown) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });

    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function openUrlInDefaultBrowser(targetUrl: string): void {
  const platform = process.platform;
  let command: string;
  let args: readonly string[];

  if (platform === "darwin") {
    command = "open";
    args = [targetUrl];
  } else if (platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", targetUrl];
  } else {
    command = "xdg-open";
    args = [targetUrl];
  }

  const child = spawn(command, [...args], {
    detached: true,
    stdio: "ignore",
  });
  child.on("error", () => undefined);
  child.unref();
}

function escapeHtml(rawValue: string): string {
  return rawValue
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildTechSelectOptionsHtml(): string {
  return listArchitectureTechVisuals()
    .map(
      (visual) =>
        `<option value="${escapeHtml(visual.slug)}">${escapeHtml(visual.displayName)}</option>`,
    )
    .join("");
}

function buildStudioHtmlPage(diagramRelativeLabel: string): string {
  const safeLabel = escapeHtml(diagramRelativeLabel);
  const techOptionsHtml = buildTechSelectOptionsHtml();
  const libraryEntriesJson = JSON.stringify(buildDrawioCustomLibraryEntries()).replace(
    /<\//g,
    "<\\/",
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>xim arch — ${safeLabel}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; width: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; }
    .topbar { height: 52px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #1e293b; border-bottom: 1px solid #334155; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; min-width: 0; }
    .badge { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #0f766e; color: #ecfdf5; font-weight: 500; white-space: nowrap; }
    .badge.saving { background: #b45309; }
    .badge.error { background: #b91c1c; }
    .actions { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
    select { border: 1px solid #475569; background: #0f172a; color: #f8fafc; padding: 5px 8px; border-radius: 6px; font-size: 13px; }
    button, a.btn { border: 1px solid #475569; background: #334155; color: #f8fafc; padding: 6px 11px; border-radius: 6px; font-size: 13px; cursor: pointer; font-weight: 500; text-decoration: none; white-space: nowrap; }
    button:hover, a.btn:hover { background: #475569; }
    button.primary { background: #2563eb; border-color: #3b82f6; }
    button.primary:hover { background: #1d4ed8; }
    button.accent { background: #0284c7; border-color: #38bdf8; }
    button.accent:hover { background: #0369a1; }
    #offlineHint { display: none; background: #78350f; color: #fef3c7; padding: 8px 16px; font-size: 13px; border-bottom: 1px solid #b45309; }
    #diagramFrame { width: 100%; height: calc(100vh - 52px); border: 0; display: block; background: #ffffff; }
    #doneBanner { display: none; height: calc(100vh - 52px); align-items: center; justify-content: center; flex-direction: column; gap: 12px; text-align: center; padding: 24px; }
    #fileInput { display: none; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <span>xim arch</span>
      <code style="color:#94a3b8;font-size:12px;">${safeLabel}</code>
      <span id="statusBadge" class="badge">Loading draw.io...</span>
    </div>
    <div class="actions">
      <select id="techSelect" aria-label="Select technology stack logo">${techOptionsHtml}</select>
      <button id="addTechBtn" class="accent" type="button">+ Add Tech</button>
      <a class="btn" href="/api/library.xml" download="xim-system-design-library.xml">Icons .xml</a>
      <input id="fileInput" type="file" accept=".drawio,.xml" />
      <button id="importBtn" type="button">Import .drawio</button>
      <button id="reloadBtn" type="button">Reload</button>
      <button id="finishBtn" class="primary" type="button">Approve &amp; Finish</button>
    </div>
  </header>
  <div id="offlineHint">
    Unable to reach <code>embed.diagrams.net</code>. Your diagram at <code>${safeLabel}</code> already embeds self-contained SVG tech icons and can be opened offline in draw.io Desktop or the VS Code Draw.io extension.
  </div>
  <iframe id="diagramFrame" src="https://embed.diagrams.net/?embed=1&proto=json&configure=1&libraries=1&spin=1&saveAndExit=1&ui=kennedy"></iframe>
  <div id="doneBanner">
    <h2>Architecture Saved</h2>
    <p style="color:#94a3b8;">Your changes were synced to <code>${safeLabel}</code>. You can close this tab and return to your terminal or AI assistant.</p>
  </div>
  <script>
    const frame = document.getElementById("diagramFrame");
    const statusBadge = document.getElementById("statusBadge");
    const fileInput = document.getElementById("fileInput");
    const doneBanner = document.getElementById("doneBanner");
    const offlineHint = document.getElementById("offlineHint");
    const techSelect = document.getElementById("techSelect");
    const ximLibraryItems = ${libraryEntriesJson};
    let currentXml = "";
    let isClosed = false;
    let isEditorReady = false;

    const offlineTimer = setTimeout(() => {
      if (!isEditorReady) {
        offlineHint.style.display = "block";
        setStatus("Offline mode", "error");
      }
    }, 10000);

    function setStatus(text, variant) {
      statusBadge.textContent = text;
      statusBadge.className = variant ? "badge " + variant : "badge";
    }

    function sendEditorConfig() {
      const config = {
        enableCustomLibraries: true,
        defaultLibraries: "xim-system-design;general",
        libraries: [
          {
            title: { main: "xim System Design" },
            entries: [
              {
                id: "xim-system-design",
                title: { main: "System Design Tech Logos" },
                desc: { main: "Docker, Kubernetes, Go, Rust, Python, Java, TS, React, Vue, Next.js, NestJS, Postgres, Redis, Kafka" },
                libs: [
                  {
                    title: { main: "xim System Design Stacks" },
                    data: ximLibraryItems
                  }
                ]
              }
            ]
          }
        ]
      };
      frame.contentWindow.postMessage(JSON.stringify({
        action: "configure",
        config
      }), "*");
    }

    async function loadFromDisk() {
      const response = await fetch("/api/diagram");
      const data = await response.json();
      currentXml = data.xml || "";
      frame.contentWindow.postMessage(JSON.stringify({
        action: "load",
        autosave: 1,
        title: data.title || "architecture.drawio",
        xml: currentXml
      }), "*");
      setStatus("Synced with disk", "");
    }

    async function saveToDisk(xml) {
      currentXml = xml;
      setStatus("Saving...", "saving");
      const response = await fetch("/api/diagram", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml })
      });
      if (!response.ok) {
        setStatus("Save failed", "error");
        return false;
      }
      const data = await response.json();
      setStatus("Saved (" + data.nodeCount + " nodes, " + data.edgeCount + " edges)", "");
      frame.contentWindow.postMessage(JSON.stringify({
        action: "status",
        message: "Saved to disk",
        modified: false
      }), "*");
      return true;
    }

    async function finishSession() {
      if (isClosed) return;
      isClosed = true;
      await fetch("/api/close", { method: "POST" }).catch(() => undefined);
      frame.style.display = "none";
      offlineHint.style.display = "none";
      doneBanner.style.display = "flex";
      setStatus("Approved & Closed", "");
    }

    window.addEventListener("message", async (event) => {
      if (!event.origin || !event.origin.includes("diagrams.net")) return;
      if (typeof event.data !== "string") return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message.event === "configure") {
        isEditorReady = true;
        clearTimeout(offlineTimer);
        offlineHint.style.display = "none";
        sendEditorConfig();
      } else if (message.event === "init") {
        isEditorReady = true;
        clearTimeout(offlineTimer);
        offlineHint.style.display = "none";
        await loadFromDisk();
      } else if (message.event === "autosave" && typeof message.xml === "string") {
        await saveToDisk(message.xml);
      } else if (message.event === "save" && typeof message.xml === "string") {
        await saveToDisk(message.xml);
        if (message.exit === true) {
          await finishSession();
        }
      } else if (message.event === "exit") {
        await finishSession();
      }
    });

    document.getElementById("addTechBtn").addEventListener("click", async () => {
      const selectedTech = techSelect.value;
      if (!selectedTech) return;
      setStatus("Adding " + selectedTech + "...", "saving");
      const response = await fetch("/api/nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tech: selectedTech })
      });
      if (!response.ok) {
        setStatus("Add failed", "error");
        return;
      }
      const data = await response.json();
      currentXml = data.xml || currentXml;
      frame.contentWindow.postMessage(JSON.stringify({
        action: "load",
        autosave: 1,
        xml: currentXml
      }), "*");
      setStatus("Added (" + data.nodeCount + " nodes)", "");
    });

    document.getElementById("reloadBtn").addEventListener("click", () => {
      void loadFromDisk();
    });

    document.getElementById("importBtn").addEventListener("click", () => {
      fileInput.click();
    });

    fileInput.addEventListener("change", async () => {
      const selected = fileInput.files && fileInput.files[0];
      if (!selected) return;
      const importedXml = await selected.text();
      const didSave = await saveToDisk(importedXml);
      if (didSave) {
        frame.contentWindow.postMessage(JSON.stringify({
          action: "load",
          autosave: 1,
          title: selected.name,
          xml: importedXml
        }), "*");
      }
    });

    document.getElementById("finishBtn").addEventListener("click", () => {
      void finishSession();
    });
  </script>
</body>
</html>
`;
}

export class HttpArchitectureStudioLauncher implements ArchitectureStudioLauncher {
  private readonly repository: ArchitectureRepository;
  private activeCloseHandler: (() => Promise<void>) | null = null;

  public constructor(repository: ArchitectureRepository) {
    this.repository = repository;
  }

  public async launchStudio(
    request: LaunchArchitectureStudioRequest,
  ): Promise<ArchitectureStudioSessionOutcome> {
    if (this.activeCloseHandler !== null) {
      await this.activeCloseHandler();
      this.activeCloseHandler = null;
    }

    const diagramFilePath = path.resolve(request.diagramFilePath);
    let existingXml = await this.repository.readDiagramXml(diagramFilePath);
    let didAutoImportFromWorkspace = false;

    if (existingXml === null) {
      const scannedSpec = await this.repository.scanWorkspaceArchitecture(request.workspaceRoot);
      existingXml = renderDrawioXml(scannedSpec);
      await this.repository.saveDiagramXml(diagramFilePath, existingXml);
      didAutoImportFromWorkspace = true;
    }

    const relativeLabel = path.relative(request.workspaceRoot, diagramFilePath).replace(/\\/g, "/");
    const displayLabel =
      relativeLabel.length > 0 && !relativeLabel.startsWith("..")
        ? relativeLabel
        : path.basename(diagramFilePath);
    const htmlPage = buildStudioHtmlPage(displayLabel);

    let resolveClosed: (() => void) | null = null;
    const closedPromise = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });

    let isServerClosed = false;
    let httpServer: Server | null = null;

    const closeServer = async (): Promise<void> => {
      if (isServerClosed) {
        return;
      }
      isServerClosed = true;
      const serverToClose = httpServer;
      if (serverToClose !== null) {
        await new Promise<void>((resolve) => {
          serverToClose.close(() => {
            resolve();
          });
          serverToClose.closeAllConnections();
        });
      }
      if (resolveClosed !== null) {
        resolveClosed();
      }
    };

    httpServer = createServer((req, res) => {
      void this.handleRequest(req, res, diagramFilePath, htmlPage, closeServer);
    });

    const listenPort = request.port ?? 0;
    await new Promise<void>((resolve, reject) => {
      httpServer?.once("error", reject);
      httpServer?.listen(listenPort, "127.0.0.1", () => {
        resolve();
      });
    });

    const addressInfo = httpServer.address();
    const boundPort =
      addressInfo !== null && typeof addressInfo !== "string" ? addressInfo.port : listenPort;
    const studioUrl = `http://127.0.0.1:${boundPort}`;

    this.activeCloseHandler = closeServer;

    if (request.shouldOpenBrowser) {
      openUrlInDefaultBrowser(studioUrl);
    }

    return {
      studioUrl,
      diagramFilePath,
      didAutoImportFromWorkspace,
      waitUntilClosed: async (): Promise<void> => {
        if (request.shouldWaitUntilClosed) {
          await closedPromise;
        }
      },
      closeServer,
    };
  }

  private async handleRequest(
    request: IncomingMessage,
    response: ServerResponse,
    diagramFilePath: string,
    htmlPage: string,
    closeServer: () => Promise<void>,
  ): Promise<void> {
    const requestUrl = request.url ?? "/";
    const method = request.method ?? "GET";

    if (method === "GET" && (requestUrl === "/" || requestUrl.startsWith("/?"))) {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(htmlPage);
      return;
    }

    if (method === "GET" && requestUrl === "/api/library.xml") {
      response.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      });
      response.end(renderDrawioCustomLibraryXml());
      return;
    }

    if (method === "GET" && requestUrl === "/api/diagram") {
      const xml = (await this.repository.readDiagramXml(diagramFilePath)) ?? "";
      sendJson(response, 200, {
        xml,
        title: path.basename(diagramFilePath),
        filePath: diagramFilePath,
      });
      return;
    }

    if (method === "PUT" && requestUrl === "/api/diagram") {
      try {
        const body = await readJsonBody(request);
        if (!isPlainRecord(body) || typeof body["xml"] !== "string") {
          sendJson(response, 400, { error: "Expected JSON body with string 'xml'." });
          return;
        }
        const xml = body["xml"];
        const parsedSpec = parseDrawioXml(xml);
        const warnings = auditArchitectureBoundaries(parsedSpec);
        await this.repository.saveDiagramXml(diagramFilePath, xml);
        sendJson(response, 200, {
          ok: true,
          nodeCount: parsedSpec.nodes.length,
          edgeCount: parsedSpec.edges.length,
          warningCount: warnings.length,
        });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(response, 400, { error: message });
      }
      return;
    }

    if (method === "POST" && requestUrl === "/api/nodes") {
      try {
        const body = await readJsonBody(request);
        if (!isPlainRecord(body) || typeof body["tech"] !== "string") {
          sendJson(response, 400, { error: "Expected JSON body with string 'tech'." });
          return;
        }
        const techSlug = normalizeTechSlug(body["tech"]);
        if (techSlug === undefined) {
          sendJson(response, 400, { error: `Unknown tech slug '${body["tech"]}'.` });
          return;
        }
        const customLabel = typeof body["label"] === "string" ? body["label"] : undefined;
        const currentXml = await this.repository.readDiagramXml(diagramFilePath);
        if (currentXml === null) {
          sendJson(response, 404, { error: "Diagram file not found." });
          return;
        }
        const currentSpec = parseDrawioXml(currentXml);
        const updatedSpec = appendTechNodeToDiagram(currentSpec, techSlug, customLabel);
        const updatedXml = renderDrawioXml(updatedSpec);
        const warnings = auditArchitectureBoundaries(updatedSpec);
        await this.repository.saveDiagramXml(diagramFilePath, updatedXml);
        sendJson(response, 200, {
          ok: true,
          xml: updatedXml,
          nodeCount: updatedSpec.nodes.length,
          edgeCount: updatedSpec.edges.length,
          warningCount: warnings.length,
        });
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        sendJson(response, 400, { error: message });
      }
      return;
    }

    if (method === "POST" && requestUrl === "/api/close") {
      sendJson(response, 200, { ok: true });
      setImmediate(() => {
        void closeServer();
      });
      return;
    }

    sendJson(response, 404, { error: "Not found" });
  }
}
