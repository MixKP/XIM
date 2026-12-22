import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { codeScanReportService } from "../../domain/class/code-scan-report-service.js";
import { gitCommitService } from "../../domain/class/git-commit-service.js";
import type { WorkspaceCodeScanner } from "../../domain/interface/workspace-code-scanner.js";
import type {
  CodeScanReport,
  CodeScanRequest,
  ScannableFile,
} from "../../domain/model/code-scan.js";

const MAX_SCAN_FILE_BYTES = 1024 * 1024;
const SCANNABLE_CODE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|cs|php|vue)$/i;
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

const collectTargetFilePaths = async (
  rootPath: string,
  targetPath: string,
  shouldIncludeTests: boolean,
  collected: Set<string>,
): Promise<void> => {
  const stats = await stat(targetPath);
  if (stats.isFile()) {
    const relativePath = path.relative(rootPath, targetPath).replace(/\\/g, "/");
    if (stats.size <= MAX_SCAN_FILE_BYTES && shouldScanFilePath(relativePath, shouldIncludeTests)) {
      collected.add(targetPath);
    }
    return;
  }
  if (!stats.isDirectory()) {
    return;
  }

  const entries = await readdir(targetPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRECTORY_NAMES.has(entry.name)) {
        await collectTargetFilePaths(
          rootPath,
          path.join(targetPath, entry.name),
          shouldIncludeTests,
          collected,
        );
      }
      continue;
    }
    if (entry.isFile()) {
      const fullPath = path.join(targetPath, entry.name);
      const relativePath = path.relative(rootPath, fullPath).replace(/\\/g, "/");
      if (!shouldScanFilePath(relativePath, shouldIncludeTests)) {
        continue;
      }
      const fileStats = await stat(fullPath);
      if (fileStats.size <= MAX_SCAN_FILE_BYTES) {
        collected.add(fullPath);
      }
    }
  }
};

export class FilesystemCodeScanner implements WorkspaceCodeScanner {
  public async scan(request: CodeScanRequest): Promise<CodeScanReport> {
    const resolvedRoot = path.resolve(request.rootPath);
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
        throw new Error(`Target path '${rawTarget}' escapes workspace root '${resolvedRoot}'.`);
      }
      await collectTargetFilePaths(
        resolvedRoot,
        resolvedTarget,
        shouldIncludeTests,
        collectedPaths,
      );
    }

    const sortedPaths = [...collectedPaths].sort((left, right) => left.localeCompare(right));
    const files: ScannableFile[] = [];
    for (const fullPath of sortedPaths) {
      const relativePath = path.relative(resolvedRoot, fullPath).replace(/\\/g, "/");
      const content = await readFile(fullPath, "utf8");
      files.push({ relativePath, content });
    }

    return codeScanReportService.analyzeFiles(resolvedRoot, files, shouldFailOnMedium);
  }
}
