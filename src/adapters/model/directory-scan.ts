export interface PackageDependencyInfo {
  readonly packageName: string | null;
  readonly dependencies: readonly string[];
}

export const IGNORED_SCAN_DIRS: ReadonlySet<string> = new Set([
  ".git",
  ".next",
  ".nuxt",
  ".turbo",
  ".venv",
  "__pycache__",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "target",
  "venv",
]);

export const SOURCE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|py|go|rs|java)$/i;
export const MAX_NODES_PER_LAYER = 8;
