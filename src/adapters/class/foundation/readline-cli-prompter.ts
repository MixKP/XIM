import { createInterface } from "node:readline/promises";
import type { CliPrompter } from "../../../domain/interface/cli-prompter.js";
import type {
  MultiSelectPromptRequest,
  SelectPromptRequest,
  TextPromptRequest,
} from "../../../domain/model/interactive-prompt.js";

export class ReadlineCliPrompter implements CliPrompter {
  public get isInteractive(): boolean {
    return Boolean(process.stdin.isTTY && process.stdout.isTTY);
  }

  public async select<T extends string>(request: SelectPromptRequest<T>): Promise<T> {
    if (request.choices.length === 0) {
      throw new Error(`Prompt '${request.message}' requires at least one choice.`);
    }

    const defaultIdx = request.defaultIndex ?? 0;
    const defaultChoice = request.choices[defaultIdx] ?? request.choices[0];
    if (defaultChoice === undefined) {
      throw new Error(`Prompt '${request.message}' has no valid default choice.`);
    }

    process.stdout.write(`\n${request.message}\n`);
    for (let index = 0; index < request.choices.length; index += 1) {
      const choice = request.choices[index];
      if (choice === undefined) {
        continue;
      }
      const hintSuffix = choice.hint ? ` — ${choice.hint}` : "";
      const defaultMarker = index === defaultIdx ? " [default]" : "";
      process.stdout.write(`  ${index + 1}) ${choice.label}${hintSuffix}${defaultMarker}\n`);
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const rawAnswer = (
        await rl.question(`Select [1-${request.choices.length}] (default ${defaultIdx + 1}): `)
      ).trim();

      if (rawAnswer.length === 0) {
        return defaultChoice.value;
      }

      const numericChoice = Number.parseInt(rawAnswer, 10);
      if (
        Number.isInteger(numericChoice) &&
        numericChoice >= 1 &&
        numericChoice <= request.choices.length
      ) {
        const picked = request.choices[numericChoice - 1];
        if (picked !== undefined) {
          return picked.value;
        }
      }

      const byValue = request.choices.find(
        (choice) => choice.value.toLowerCase() === rawAnswer.toLowerCase(),
      );
      if (byValue !== undefined) {
        return byValue.value;
      }

      return defaultChoice.value;
    } finally {
      rl.close();
    }
  }

  public async multiSelect<T extends string>(
    request: MultiSelectPromptRequest<T>,
  ): Promise<readonly T[]> {
    if (request.choices.length === 0) {
      return [];
    }

    const defaultSet = new Set<string>(request.defaultValues ?? []);
    process.stdout.write(`\n${request.message}\n`);
    for (let index = 0; index < request.choices.length; index += 1) {
      const choice = request.choices[index];
      if (choice === undefined) {
        continue;
      }
      const hintSuffix = choice.hint ? ` — ${choice.hint}` : "";
      const defaultMarker = defaultSet.has(choice.value) ? " [default]" : "";
      process.stdout.write(`  ${index + 1}) ${choice.label}${hintSuffix}${defaultMarker}\n`);
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const rawAnswer = (
        await rl.question(
          `Select numbers separated by commas (e.g. 1,2), 'all', or Enter for defaults: `,
        )
      ).trim();

      if (rawAnswer.length === 0) {
        const defaults = request.choices
          .filter((choice) => defaultSet.has(choice.value))
          .map((choice) => choice.value);
        if (defaults.length > 0) {
          return defaults;
        }
        const firstChoice = request.choices[0];
        return firstChoice !== undefined ? [firstChoice.value] : [];
      }

      if (rawAnswer.toLowerCase() === "all") {
        return request.choices.map((choice) => choice.value);
      }

      const selected: T[] = [];
      const seenValues = new Set<string>();
      for (const token of rawAnswer.split(",")) {
        const cleaned = token.trim();
        const numeric = Number.parseInt(cleaned, 10);
        const byIndex =
          Number.isInteger(numeric) && numeric >= 1 && numeric <= request.choices.length
            ? request.choices[numeric - 1]
            : undefined;
        const matched =
          byIndex ??
          request.choices.find((choice) => choice.value.toLowerCase() === cleaned.toLowerCase());
        if (matched !== undefined && !seenValues.has(matched.value)) {
          seenValues.add(matched.value);
          selected.push(matched.value);
        }
      }

      if (selected.length > 0) {
        return selected;
      }

      const firstChoice = request.choices[0];
      return firstChoice !== undefined ? [firstChoice.value] : [];
    } finally {
      rl.close();
    }
  }

  public async inputText(request: TextPromptRequest): Promise<string> {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const defaultSuffix = request.defaultValue ? ` (default: ${request.defaultValue})` : "";
      const rawAnswer = (await rl.question(`\n${request.message}${defaultSuffix}: `)).trim();
      if (rawAnswer.length === 0 && request.defaultValue !== undefined) {
        return request.defaultValue;
      }
      return rawAnswer;
    } finally {
      rl.close();
    }
  }
}
