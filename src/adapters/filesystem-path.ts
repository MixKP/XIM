import { access, readFile } from "node:fs/promises";
import path from "node:path";

export function resolveUserPath(rawPath: string, baseDir: string, homeDir: string): string {
  if (rawPath.startsWith("~/")) {
    return path.join(homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNodeErrorWithCode(error: unknown, expectedCode: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as NodeJS.ErrnoException).code === expectedCode
  );
}

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch (error: unknown) {
    if (isNodeErrorWithCode(error, "ENOENT")) {
      return false;
    }
    throw error;
  }
}

function parseJsonObjectStrict(rawText: string, filePath: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in '${filePath}': ${reason}`);
  }

  if (!isPlainRecord(parsed)) {
    throw new Error(`Expected a JSON object at root of '${filePath}'.`);
  }
  return parsed;
}

export async function readValidatedJsonObject(filePath: string): Promise<Record<string, unknown>> {
  const hasFile = await pathExists(filePath);
  if (!hasFile) {
    return {};
  }

  const rawText = await readFile(filePath, "utf8");
  if (rawText.trim().length === 0) {
    return {};
  }

  return parseJsonObjectStrict(rawText, filePath);
}
