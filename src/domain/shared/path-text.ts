export function normalizeForwardSlashes(rawPath: string): string {
  return rawPath.replace(/\\/g, "/");
}

export function extractPathBaseName(rawPath: string): string {
  const normalized = normalizeForwardSlashes(rawPath).replace(/\/+$/, "");
  const lastSlash = normalized.lastIndexOf("/");
  return lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
}
