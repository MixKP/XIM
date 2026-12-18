import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import path from "node:path";
import { auditArchitectureBoundaries } from "../../domain/architecture/architecture-auditor.js";
import { normalizeTechSlug } from "../../domain/architecture/architecture-tech-icons.js";
import type {
  ArchitectureRepository,
  ArchitectureStudioLauncher,
  ArchitectureStudioSessionOutcome,
  LaunchArchitectureStudioRequest,
} from "../../domain/architecture/architecture-types.js";
import { parseDrawioXml } from "../../domain/architecture/drawio-xml-parser.js";
import {
  appendTechNodeToDiagram,
  renderDrawioCustomLibraryXml,
  renderDrawioXml,
} from "../../domain/architecture/drawio-xml-renderer.js";
import { isPlainRecord } from "../system/filesystem-path.js";
import { buildStudioHtmlPage } from "./architecture-studio-page.js";

const MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024;
const LOOPBACK_HOST = "127.0.0.1";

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
      httpServer?.listen(listenPort, LOOPBACK_HOST, () => {
        resolve();
      });
    });

    const addressInfo = httpServer.address();
    const boundPort =
      addressInfo !== null && typeof addressInfo !== "string" ? addressInfo.port : listenPort;
    const studioUrl = `http://${LOOPBACK_HOST}:${boundPort}`;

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
      await this.handleSaveDiagram(request, response, diagramFilePath);
      return;
    }

    if (method === "POST" && requestUrl === "/api/nodes") {
      await this.handleAppendNode(request, response, diagramFilePath);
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

  private async handleSaveDiagram(
    request: IncomingMessage,
    response: ServerResponse,
    diagramFilePath: string,
  ): Promise<void> {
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
  }

  private async handleAppendNode(
    request: IncomingMessage,
    response: ServerResponse,
    diagramFilePath: string,
  ): Promise<void> {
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
  }
}
