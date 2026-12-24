class PathTextService {
  public normalizeForwardSlashes(rawPath: string): string {
    return rawPath.replace(/\\/g, "/");
  }

  public trimTrailingCharacter(rawValue: string, targetChar: string): string {
    if (targetChar.length !== 1) {
      return rawValue;
    }
    const targetCode = targetChar.charCodeAt(0);
    let endIndex = rawValue.length;
    while (endIndex > 0 && rawValue.charCodeAt(endIndex - 1) === targetCode) {
      endIndex -= 1;
    }
    return endIndex === rawValue.length ? rawValue : rawValue.slice(0, endIndex);
  }

  public extractPathBaseName(rawPath: string): string {
    const normalized = this.trimTrailingCharacter(this.normalizeForwardSlashes(rawPath), "/");
    const lastSlash = normalized.lastIndexOf("/");
    return lastSlash === -1 ? normalized : normalized.slice(lastSlash + 1);
  }
}

export const pathTextService = new PathTextService();
