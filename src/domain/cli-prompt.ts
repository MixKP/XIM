export interface PromptChoice<T extends string = string> {
  readonly value: T;
  readonly label: string;
  readonly hint?: string;
}

export interface SelectPromptRequest<T extends string = string> {
  readonly message: string;
  readonly choices: readonly PromptChoice<T>[];
  readonly defaultIndex?: number;
}

export interface MultiSelectPromptRequest<T extends string = string> {
  readonly message: string;
  readonly choices: readonly PromptChoice<T>[];
  readonly defaultValues?: readonly T[];
}

export interface TextPromptRequest {
  readonly message: string;
  readonly defaultValue?: string;
}

export interface CliPrompter {
  readonly isInteractive: boolean;
  select<T extends string>(request: SelectPromptRequest<T>): Promise<T>;
  multiSelect<T extends string>(request: MultiSelectPromptRequest<T>): Promise<readonly T[]>;
  inputText(request: TextPromptRequest): Promise<string>;
}
