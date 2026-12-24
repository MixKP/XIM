import { readdir, readFile, stat } from "node:fs/promises";
import type { Stats } from "node:fs";
import path from "node:path";
import { codeScanReportService } from "../../../domain/class/scan/code-scan-report-service.js";
import { gitCommitService } from "../../../domain/class/git/git-commit-service.js";
import type { WorkspaceCodeScanner } from "../../../domain/interface/workspace-code-scanner.js";
import type {
  CodeScanFailure,
  CodeScanOutcome,
  CodeScanRequest,
  ScannableFile,
} from "../../../domain/model/code-scan.js";
import { filesystemPathService } from "../foundation/filesystem-path-service.js";

const MAX_SCAN_FILE_BYTES = 1024 * 1024;
const SCANNABLE_CODE_PATTERN =
  /(?:\.(?:ts|tsx|js|jsx|mjs|cjs|css|scss|html|htm|py|go|rs|java|kt|cs|php|vue|sh|yml|yaml|tf|drawio)$|(?:^|\/)(?:Dockerfile(?:\.[^/]+)?|package\.json)$)/i;
const TEST_FILE_PATTERN = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\.[A-Za-z0-9]+$/i;
const IGNORED_DIRECTORY_NAMES: ReadonlySet<string> = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".turbo",
  "target",
  "vendor",
  ".venv",
  "__pycache__",
]);

type FsAttempt<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errnoCode: string; readonly detail: string };

const extractErrnoInfo = (
  error: unknown,
): { readonly errnoCode: string; readonly detail: string } => {
  const errnoCode =
    filesystemPathService.isPlainRecord(error) && typeof error["code"] === "string"
      ? error["code"]
      : "UNKNOWN";
  const detail = error instanceof Error ? error.message : String(error);
  return { errnoCode, detail };
};

const tryStatPath = async (targetPath: string): Promise<FsAttempt<Stats>> => {
  try {
    const value = await stat(targetPath);
    return { ok: true, value };
  } catch (error: unknown) {
    const { errnoCode, detail } = extractErrnoInfo(error);
    return { ok: false, errnoCode, detail };
  }
};

const tryReadUtf8File = async (filePath: string): Promise<FsAttempt<string>> => {
  try {
    const value = await readFile(filePath, "utf8");
    return { ok: true, value };
  } catch (error: unknown) {
    const { errnoCode, detail } = extractErrnoInfo(error);
    return { ok: false, errnoCode, detail };
  }
};

const isPathWithinRoot = (rootPath: string, candidatePath: string): boolean => {
  const relative = path.relative(rootPath, candidatePath);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
};

const shouldScanFilePath = (relativePath: string, shouldIncludeTests: boolean): boolean => {
  const normalized = relativePath.replace(/\\/g, "/");
  if (gitCommitService.findBlockedSecretFiles([normalized]).length > 0) {
    return true;
  }
  if (!SCANNABLE_CODE_PATTERN.test(normalized)) {
    return false;
  }
  if (!shouldIncludeTests && TEST_FILE_PATTERN.test(normalized)) {
    return false;
  }
  return true;
};

const mapFsFailure = (
  location: string,
  errnoCode: string,
  detail: string,
  notFoundCode: "root-not-found" | "target-not-found",
  notFoundHint: string,
): CodeScanFailure => {
  if (errnoCode === "ENOENT") {
    return {
      status: "failed",
      code: notFoundCode,
      location,
      reason: `Path does not exist (${errnoCode}).`,
      hint: notFoundHint,
    };
  }
  if (errnoCode === "EACCES" || errnoCode === "EPERM") {
    return {
      status: "failed",
      code: "permission-denied",
      location,
      reason: `Read permission denied (${errnoCode}): ${detail}`,
      hint: "Grant read permissions on this path or narrow the scan scope via explicit 'paths'.",
    };
  }
  return {
    status: "failed",
    code: "file-read-failed",
    location,
    reason: `Filesystem read failed (${errnoCode}): ${detail}`,
    hint: "Verify the path is accessible, not a broken symlink, and contains valid UTF-8 text.",
  };
};

const addEligibleFile = (
  rootPath: string,
  filePath: string,
  fileSize: number,
  shouldIncludeTests: boolean,
  collected: Set<string>,
): void => {
  const relativePath = path.relative(rootPath, filePath).replace(/\\/g, "/");
  if (fileSize <= MAX_SCAN_FILE_BYTES && shouldScanFilePath(relativePath, shouldIncludeTests)) {
    collected.add(filePath);
  }
};

const collectEligibleFileEntry = async (
  rootPath: string,
  fullPath: string,
  shouldIncludeTests: boolean,
  collected: Set<string>,
): Promise<void> => {
  const relativePath = path.relative(rootPath, fullPath).replace(/\\/g, "/");
  if (!shouldScanFilePath(relativePath, shouldIncludeTests)) {
    return;
  }
  const fileStat = await tryStatPath(fullPath);
  if (fileStat.ok && fileStat.value.size <= MAX_SCAN_FILE_BYTES) {
    collected.add(fullPath);
  }
};

const collectDirectoryChildren = async (
  rootPath: string,
  dirPath: string,
  shouldIncludeTests: boolean,
  collected: Set<string>,
): Promise<CodeScanFailure | null> => {
  const entries = await readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRECTORY_NAMES.has(entry.name)) {
        continue;
      }
      const nestedFailure = await collectTargetFilePaths(
        rootPath,
        fullPath,
        shouldIncludeTests,
        collected,
      );
      if (nestedFailure !== null) {
        return nestedFailure;
      }
      continue;
    }
    if (entry.isFile()) {
      await collectEligibleFileEntry(rootPath, fullPath, shouldIncludeTests, collected);
    }
  }
  return null;
};

const collectTargetFilePaths = async (
  rootPath: string,
  targetPath: string,
  shouldIncludeTests: boolean,
  collected: Set<string>,
): Promise<CodeScanFailure | null> => {
  const statAttempt = await tryStatPath(targetPath);
  if (!statAttempt.ok) {
    return mapFsFailure(
      targetPath,
      statAttempt.errnoCode,
      statAttempt.detail,
      "target-not-found",
      `Verify the target path relative to '${rootPath}' or omit 'paths' to scan the full workspace.`,
    );
  }
  const stats = statAttempt.value;
  if (stats.isFile()) {
    addEligibleFile(rootPath, targetPath, stats.size, shouldIncludeTests, collected);
    return null;
  }
  if (!stats.isDirectory()) {
    return null;
  }
  return collectDirectoryChildren(rootPath, targetPath, shouldIncludeTests, collected);
};

export class FilesystemCodeScanner implements WorkspaceCodeScanner {
  public async scan(request: CodeScanRequest): Promise<CodeScanOutcome> {
    const resolvedRoot = path.resolve(request.rootPath);
    const rootStat = await tryStatPath(resolvedRoot);
    if (!rootStat.ok) {
      return mapFsFailure(
        resolvedRoot,
        rootStat.errnoCode,
        rootStat.detail,
        "root-not-found",
        "Pass an existing project directory via '--cwd <dir>' (or 'cwd' in xim_scan_code).",
      );
    }
    if (!rootStat.value.isDirectory()) {
      return {
        status: "failed",
        code: "root-not-directory",
        location: resolvedRoot,
        reason: "Workspace root points to a file instead of a directory.",
        hint: "Set '--cwd' (or 'cwd') to the project directory and pass specific files in 'paths'.",
      };
    }

    const shouldIncludeTests = request.shouldIncludeTests ?? false;
    const shouldFailOnMedium = request.shouldFailOnMedium ?? false;
    const rawTargets =
      request.targetPaths !== undefined && request.targetPaths.length > 0
        ? request.targetPaths
        : ["."];

    const collectedPaths = new Set<string>();
    for (const rawTarget of rawTargets) {
      const resolvedTarget = path.resolve(resolvedRoot, rawTarget);
      if (!isPathWithinRoot(resolvedRoot, resolvedTarget)) {
        return {
          status: "failed",
          code: "target-escapes-root",
          location: `${resolvedTarget} (from '${rawTarget}')`,
          reason: `Target path '${rawTarget}' escapes workspace root '${resolvedRoot}'.`,
          hint: "Pass relative paths inside the workspace root without '..' traversal segments.",
        };
      }
      const collectFailure = await collectTargetFilePaths(
        resolvedRoot,
        resolvedTarget,
        shouldIncludeTests,
        collectedPaths,
      );
      if (collectFailure !== null) {
        return collectFailure;
      }
    }

    const sortedPaths = [...collectedPaths].sort((left, right) => left.localeCompare(right));
    const files: ScannableFile[] = [];
    for (const fullPath of sortedPaths) {
      const readAttempt = await tryReadUtf8File(fullPath);
      if (!readAttempt.ok) {
        return mapFsFailure(
          fullPath,
          readAttempt.errnoCode,
          readAttempt.detail,
          "target-not-found",
          "Ensure the file still exists and is readable UTF-8 source text.",
        );
      }
      const relativePath = path.relative(resolvedRoot, fullPath).replace(/\\/g, "/");
      files.push({ relativePath, content: readAttempt.value });
    }

    const report = codeScanReportService.analyzeFiles(resolvedRoot, files, shouldFailOnMedium);
    return { status: "completed", report };
  }
}
