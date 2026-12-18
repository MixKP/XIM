import { filesystemPathService } from "../system/filesystem-path.service.js";

export interface FormatProcessOutputErrorOptions {
  readonly maxLines?: number;
  readonly noiseLinePattern?: RegExp;
}

const DEFAULT_MAX_ERROR_LINES = 20;

export class ProcessErrorService {
  public formatProcessOutputError(
    error: unknown,
    options: FormatProcessOutputErrorOptions = {},
  ): string {
    const maxLines = options.maxLines ?? DEFAULT_MAX_ERROR_LINES;
    const noiseLinePattern = options.noiseLinePattern;
    const stderr =
      filesystemPathService.isPlainRecord(error) && typeof error["stderr"] === "string"
        ? error["stderr"]
        : "";
    const stdout =
      filesystemPathService.isPlainRecord(error) && typeof error["stdout"] === "string"
        ? error["stdout"]
        : "";
    const combined = [stderr, stdout]
      .join("\n")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(
        (line) =>
          line.length > 0 && (noiseLinePattern === undefined || !noiseLinePattern.test(line)),
      );

    if (combined.length > 0) {
      return combined.slice(-maxLines).join("\n");
    }
    return error instanceof Error ? error.message : String(error);
  }
}

export const processErrorService = new ProcessErrorService();

export const formatProcessOutputError = (
  error: unknown,
  options: FormatProcessOutputErrorOptions = {},
): string => processErrorService.formatProcessOutputError(error, options);
