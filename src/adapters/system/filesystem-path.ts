import { access, readFile } from "node:fs/promises";
import path from "node:path";

export const resolveUserPath = (rawPath: string, baseDir: string, homeDir: string): string => {
  if (rawPath.startsWith("~/")) {
    return path.join(homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
};

export const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const isNodeErrorWithCode = (error: unknown, expectedCode: string): boolean => {
  return isPlainRecord(error) && error["code"] === expectedCode;
};

export const pathExists = async (targetPath: string): Promise<boolean> => {
  try {
    await access(targetPath);
    return true;
  } catch (error: unknown) {
    if (isNodeErrorWithCode(error, "ENOENT")) {
      return false;
    }
    throw error;
  }
};

const parseJsonObjectStrict = (rawText: string, filePath: string): Record<string, unknown> => {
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
};

export const readTextFileIfPresent = async (filePath: string): Promise<string | null> => {
  if (!(await pathExists(filePath))) {
    return null;
  }
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
};

export const parseJsonObjectSafely = (rawText: string): Record<string, unknown> | null => {
  try {
    const parsed: unknown = JSON.parse(rawText);
    return isPlainRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const readValidatedJsonObject = async (
  filePath: string,
): Promise<Record<string, unknown>> => {
  const hasFile = await pathExists(filePath);
  if (!hasFile) {
    return {};
  }

  const rawText = await readFile(filePath, "utf8");
  if (rawText.trim().length === 0) {
    return {};
  }

  return parseJsonObjectStrict(rawText, filePath);
};
