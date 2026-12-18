import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import {
  auditArchitectureBoundaries,
  parseDrawioXml,
  renderDrawioXml,
  type ArchitectureRepository,
  type ArchitectureStudioLauncher,
  type ArchitectureStudioSessionOutcome,
  type LaunchArchitectureStudioRequest,
} from "../domain/architecture-diagram.js";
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

function buildStudioHtmlPage(diagramRelativeLabel: string): string {
  const safeLabel = diagramRelativeLabel
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>xim arch — ${safeLabel}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; width: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; }
    .topbar { height: 50px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; background: #1e293b; border-bottom: 1px solid #334155; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; }
    .badge { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: #0f766e; color: #ecfdf5; font-weight: 500; }
    .badge.saving { background: #b45309; }
    .badge.error { background: #b91c1c; }
    .actions { display: flex; align-items: center; gap: 8px; }
    button { border: 1px solid #475569; background: #334155; color: #f8fafc; padding: 6px 12px; border-radius: 6px; font-size: 13px; cursor: pointer; font-weight: 500; }
    button:hover { background: #475569; }
    button.primary { background: #2563eb; border-color: #3b82f6; }
    button.primary:hover { background: #1d4ed8; }
    #diagramFrame { width: 100%; height: calc(100vh - 50px); border: 0; display: block; background: #ffffff; }
    #doneBanner { display: none; height: calc(100vh - 50px); align-items: center; justify-content: center; flex-direction: column; gap: 12px; text-align: center; padding: 24px; }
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
      <input id="fileInput" type="file" accept=".drawio,.xml" />
      <button id="importBtn" type="button">Import .drawio</button>
      <button id="reloadBtn" type="button">Reload</button>
      <button id="finishBtn" class="primary" type="button">Approve &amp; Finish</button>
    </div>
  </header>
  <iframe id="diagramFrame" src="https://embed.diagrams.net/?embed=1&proto=json&spin=1&saveAndExit=1&ui=kennedy"></iframe>
  <div id="doneBanner">
    <h2>Architecture Saved</h2>
    <p style="color:#94a3b8;">Your changes were synced to <code>${safeLabel}</code>. You can close this tab and return to your terminal or AI assistant.</p>
  </div>
  <script>
    const frame = document.getElementById("diagramFrame");
    const statusBadge = document.getElementById("statusBadge");
    const fileInput = document.getElementById("fileInput");
    const doneBanner = document.getElementById("doneBanner");
    let currentXml = "";
    let isClosed = false;

    function setStatus(text, variant) {
      statusBadge.textContent = text;
      statusBadge.className = variant ? "badge " + variant : "badge";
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
      if (message.event === "init") {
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
