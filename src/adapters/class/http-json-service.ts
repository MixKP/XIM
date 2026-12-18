import { spawn } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";

const DEFAULT_MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024;

export class HttpJsonService {
  public readJsonRequestBody(
    request: IncomingMessage,
    maxBytes: number = DEFAULT_MAX_REQUEST_BODY_BYTES,
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      let totalBytes = 0;

      request.on("data", (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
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

  public sendJsonResponse(response: ServerResponse, statusCode: number, payload: unknown): void {
    const body = JSON.stringify(payload);
    response.writeHead(statusCode, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    response.end(body);
  }

  public openUrlInDefaultBrowser(targetUrl: string): void {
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
}

export const httpJsonService = new HttpJsonService();

export const readJsonRequestBody = (
  request: IncomingMessage,
  maxBytes: number = DEFAULT_MAX_REQUEST_BODY_BYTES,
): Promise<unknown> => httpJsonService.readJsonRequestBody(request, maxBytes);

export const sendJsonResponse = (
  response: ServerResponse,
  statusCode: number,
  payload: unknown,
): void => httpJsonService.sendJsonResponse(response, statusCode, payload);

export const openUrlInDefaultBrowser = (targetUrl: string): void =>
  httpJsonService.openUrlInDefaultBrowser(targetUrl);
