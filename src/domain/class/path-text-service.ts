export class PathTextService {
  public normalizeForwardSlashes(rawPath: string): string {
    return rawPath.replace(/\\/g, "/");
  }

  public extractPathBaseName(rawPath: string): string {
    const normalized = this.normalizeForwardSlashes(rawPath).replace(/\/+$/, "");
    const lastSlash = normalized.lastIndexOf("/");
    return lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
  }
}

export const pathTextService = new PathTextService();

export const normalizeForwardSlashes = (rawPath: string): string =>
  pathTextService.normalizeForwardSlashes(rawPath);

export const extractPathBaseName = (rawPath: string): string =>
  pathTextService.extractPathBaseName(rawPath);
