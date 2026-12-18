import type {
  MultiSelectPromptRequest,
  SelectPromptRequest,
  TextPromptRequest,
} from "../model/interactive-prompt.js";

export interface CliPrompter {
  readonly isInteractive: boolean;
  select<T extends string>(request: SelectPromptRequest<T>): Promise<T>;
  multiSelect<T extends string>(request: MultiSelectPromptRequest<T>): Promise<readonly T[]>;
  inputText(request: TextPromptRequest): Promise<string>;
}
