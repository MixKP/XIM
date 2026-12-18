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
