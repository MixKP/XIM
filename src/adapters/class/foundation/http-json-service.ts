import { spawn } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { ReadJsonBodyOutcome } from "../../model/http-json-body-outcome.js";

const DEFAULT_MAX_REQUEST_BODY_BYTES = 2 * 1024 * 1024;
const SAFE_BROWSER_URL_PATTERN = /^https?:\/\/[^\s"&|<>^`]+$/i;

class HttpJsonService {
  public readJsonRequestBody(
    request: IncomingMessage,
    maxBytes: number = DEFAULT_MAX_REQUEST_BODY_BYTES,
  ): Promise<ReadJsonBodyOutcome> {
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let isSettled = false;

      const finish = (outcome: ReadJsonBodyOutcome): void => {
        if (isSettled) {
          return;
        }
        isSettled = true;
        resolve(outcome);
      };

      request.on("data", (chunk: Buffer) => {
        totalBytes += chunk.length;
        if (totalBytes > maxBytes) {
          finish({ status: "payload_too_large" });
          request.destroy();
          return;
        }
        chunks.push(chunk);
      });

      request.on("end", () => {
        if (isSettled) {
          return;
        }
        try {
          const rawText = Buffer.concat(chunks).toString("utf8");
          const parsed: unknown = rawText.length > 0 ? JSON.parse(rawText) : {};
          finish({ status: "ok", body: parsed });
        } catch {
          finish({ status: "invalid_json" });
        }
      });

      request.on("error", () => {
        finish({ status: "stream_error" });
      });
    });
  }

  public sendJsonResponse(response: ServerResponse, statusCode: number, payload: unknown): void {
    const body = JSON.stringify(payload);
    response.writeHead(statusCode, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    response.end(body);
  }

  public openUrlInDefaultBrowser(targetUrl: string): void {
    if (!SAFE_BROWSER_URL_PATTERN.test(targetUrl)) {
      throw new Error("Refusing to open non-HTTP(S) URL in browser.");
    }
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
