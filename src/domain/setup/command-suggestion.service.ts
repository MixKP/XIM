export class CommandSuggestionService {
  public computeEditDistance(left: string, right: string): number {
    const source = left.toLowerCase();
    const target = right.toLowerCase();
    const sourceLen = source.length;
    const targetLen = target.length;

    if (sourceLen === 0) {
      return targetLen;
    }
    if (targetLen === 0) {
      return sourceLen;
    }

    let previousRow: number[] = Array.from({ length: targetLen + 1 }, (_, index) => index);

    for (let rowIndex = 1; rowIndex <= sourceLen; rowIndex += 1) {
      const currentRow: number[] = [rowIndex];
      const sourceChar = source[rowIndex - 1];

      for (let colIndex = 1; colIndex <= targetLen; colIndex += 1) {
        const targetChar = target[colIndex - 1];
        const substitutionCost = sourceChar === targetChar ? 0 : 1;
        const deletion = (previousRow[colIndex] ?? 0) + 1;
        const insertion = (currentRow[colIndex - 1] ?? 0) + 1;
        const substitution = (previousRow[colIndex - 1] ?? 0) + substitutionCost;
        currentRow.push(Math.min(deletion, insertion, substitution));
      }

      previousRow = currentRow;
    }

    return previousRow[targetLen] ?? targetLen;
  }

  public suggestClosestCommand(
    input: string,
    candidates: readonly string[],
    maxDistance: number = 2,
  ): string | null {
    const normalized = input.trim().toLowerCase();
    if (normalized.length === 0) {
      return null;
    }

    let bestCandidate: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const candidate of candidates) {
      const lowerCandidate = candidate.toLowerCase();
      if (lowerCandidate.startsWith(normalized) && normalized.length >= 2) {
        return candidate;
      }

      const distance = this.computeEditDistance(normalized, lowerCandidate);
      if (distance <= maxDistance && distance < bestDistance) {
        bestDistance = distance;
        bestCandidate = candidate;
      }
    }

    return bestCandidate;
  }
}

export const commandSuggestionService = new CommandSuggestionService();

export const computeEditDistance = (left: string, right: string): number =>
  commandSuggestionService.computeEditDistance(left, right);

export const suggestClosestCommand = (
  input: string,
  candidates: readonly string[],
  maxDistance: number = 2,
): string | null => commandSuggestionService.suggestClosestCommand(input, candidates, maxDistance);
