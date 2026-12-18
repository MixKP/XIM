import { access, readFile } from "node:fs/promises";
import path from "node:path";

export class FilesystemPathService {
  public resolveUserPath(rawPath: string, baseDir: string, homeDir: string): string {
    if (rawPath.startsWith("~/")) {
      return path.join(homeDir, rawPath.slice(2));
    }
    return path.isAbsolute(rawPath) ? rawPath : path.resolve(baseDir, rawPath);
  }

  public isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  public isNodeErrorWithCode(error: unknown, expectedCode: string): boolean {
    return this.isPlainRecord(error) && error["code"] === expectedCode;
  }

  public async pathExists(targetPath: string): Promise<boolean> {
    try {
      await access(targetPath);
      return true;
    } catch (error: unknown) {
      if (this.isNodeErrorWithCode(error, "ENOENT")) {
        return false;
      }
      throw error;
    }
  }

  public async readTextFileIfPresent(filePath: string): Promise<string | null> {
    if (!(await this.pathExists(filePath))) {
      return null;
    }
    try {
      return await readFile(filePath, "utf8");
    } catch {
      return null;
    }
  }

  public parseJsonObjectSafely(rawText: string): Record<string, unknown> | null {
    try {
      const parsed: unknown = JSON.parse(rawText);
      return this.isPlainRecord(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  public async readValidatedJsonObject(filePath: string): Promise<Record<string, unknown>> {
    const hasFile = await this.pathExists(filePath);
    if (!hasFile) {
      return {};
    }

    const rawText = await readFile(filePath, "utf8");
    if (rawText.trim().length === 0) {
      return {};
    }

    return this.parseJsonObjectStrict(rawText, filePath);
  }

  private parseJsonObjectStrict(rawText: string, filePath: string): Record<string, unknown> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Invalid JSON in '${filePath}': ${reason}`);
    }

    if (!this.isPlainRecord(parsed)) {
      throw new Error(`Expected a JSON object at root of '${filePath}'.`);
    }
    return parsed;
  }
}

export const filesystemPathService = new FilesystemPathService();

export const resolveUserPath = (rawPath: string, baseDir: string, homeDir: string): string =>
  filesystemPathService.resolveUserPath(rawPath, baseDir, homeDir);

export const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  filesystemPathService.isPlainRecord(value);

export const isNodeErrorWithCode = (error: unknown, expectedCode: string): boolean =>
  filesystemPathService.isNodeErrorWithCode(error, expectedCode);

export const pathExists = (targetPath: string): Promise<boolean> =>
  filesystemPathService.pathExists(targetPath);

export const readTextFileIfPresent = (filePath: string): Promise<string | null> =>
  filesystemPathService.readTextFileIfPresent(filePath);

export const parseJsonObjectSafely = (rawText: string): Record<string, unknown> | null =>
  filesystemPathService.parseJsonObjectSafely(rawText);

export const readValidatedJsonObject = (filePath: string): Promise<Record<string, unknown>> =>
  filesystemPathService.readValidatedJsonObject(filePath);
