export function readRequiredFlagValue(
  args: readonly string[],
  flagIndex: number,
  flagName: string,
): string {
  const nextValue = args[flagIndex + 1];
  if (nextValue === undefined || nextValue.trim().length === 0 || nextValue.startsWith("--")) {
    throw new Error(`${flagName} requires a value.`);
  }
  return nextValue;
}
