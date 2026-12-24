import type {
  CodeScanFinding,
  ScanIssueSeverity,
  TrustworthyAiVerdict,
} from "../../model/code-scan.js";

const CODE_FILE_PATTERN = /\.(?:ts|tsx|js|jsx|mjs|cjs|java|cs|py|go|kt|swift)$/i;
const INTERFACE_LANG_PATTERN = /\.(?:ts|tsx|java|cs|kt)$/i;
const EMPTY_COMPOSITE_INTERFACE_PATTERN =
  /\binterface\s+([A-Z][A-Za-z0-9_]*)\s+extends\s+[^{}\r\n]{1,160}\{\s*\}/;
const PROMPT_CONTEXT_PATTERN = /\b(?:systemPrompt|userPrompt|aiPrompt|llmPrompt|prompt)\b/i;
const SENSITIVE_INTERPOLATION_PATTERN =
  /\$\{[^}\r\n]{0,80}\b(?:password|secret|apiKey|accessToken|privateKey|ssn|creditCard|nationalId)\b/i;
const MODEL_OUTPUT_VAR_PATTERN =
  /\b(?:llmOutput|aiOutput|aiResponse|modelOutput|completionText|agentCommand)\b/;
const DANGEROUS_SINK_PATTERN =
  /\b(?:execSync|exec|spawn|eval)\s*\(|\bnew\s+Function\s*\(|\.innerHTML\s*=|\.query\s*\(/;
const CATCH_HEADER_PATTERN = /\bcatch\s*(?:\(\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*(?::[^)]*)?\))?\s*\{/;
const OPAQUE_ERROR_PHRASES: readonly string[] = [
  '"something went wrong"',
  "'something went wrong'",
  '"unknown error"',
  "'unknown error'",
  '"unexpected error occurred"',
  "'unexpected error occurred'",
];

const TRUST_PENALTY_BY_SEVERITY: Readonly<Record<ScanIssueSeverity, number>> = {
  critical: 30,
  high: 15,
  medium: 5,
  low: 2,
};

const analyzeLineTrustRules = (
  filePath: string,
  lineNumber: number,
  rawLine: string,
  isTestFile: boolean,
  findings: CodeScanFinding[],
): void => {
  const trimmed = rawLine.trim();
  if (trimmed.length === 0) {
    return;
  }

  if (!isTestFile && INTERFACE_LANG_PATTERN.test(filePath)) {
    const emptyInterfaceMatch = EMPTY_COMPOSITE_INTERFACE_PATTERN.exec(trimmed);
    if (emptyInterfaceMatch?.[1] !== undefined) {
      findings.push({
        ruleId: "trustworthy-ai-phantom-empty-interface",
        category: "architecture",
        severity: "medium",
        filePath,
        lineNumber,
        codeSnippet: trimmed.slice(0, 140),
        message: `Empty composite interface '${emptyInterfaceMatch[1]}' adds speculative indirection without new contract members.`,
        hint: "Consolidate single-implementer sub-interfaces into one cohesive domain port, or declare explicit contract members instead of an empty pass-through interface.",
      });
    }
  }

  if (PROMPT_CONTEXT_PATTERN.test(trimmed) && SENSITIVE_INTERPOLATION_PATTERN.test(trimmed)) {
    findings.push({
      ruleId: "trustworthy-ai-prompt-secret-or-pii-leak",
      category: "security",
      severity: "high",
      owaspCategory: "owasp-02-2025 | AWS-Trustworthy-AI:Privacy-Security",
      filePath,
      lineNumber,
      codeSnippet: trimmed.slice(0, 140),
      message:
        "Sensitive secret or PII identifier interpolated directly into an AI prompt template.",
      hint: "Redact or tokenize secrets and PII before constructing AI prompts; pass only least-privilege anonymized context.",
    });
  }

  if (MODEL_OUTPUT_VAR_PATTERN.test(trimmed) && DANGEROUS_SINK_PATTERN.test(trimmed)) {
    findings.push({
      ruleId: "trustworthy-ai-unverified-model-output-sink",
      category: "security",
      severity: "critical",
      owaspCategory: "owasp-05-2025 | AWS-Trustworthy-AI:Safety-Controllability",
      filePath,
      lineNumber,
      codeSnippet: trimmed.slice(0, 140),
      message:
        "Unverified AI/LLM output passed directly into a shell, code-execution, SQL, or HTML sink.",
      hint: "Validate AI outputs against a strict allowlist schema and require human-in-the-loop confirmation before invoking shell, database, or HTML sinks.",
    });
  }
};

const analyzeOpaqueCatchBlocks = (
  filePath: string,
  lines: readonly string[],
  findings: CodeScanFinding[],
): void => {
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx] ?? "";
    const catchMatch = CATCH_HEADER_PATTERN.exec(line);
    if (catchMatch === null) {
      continue;
    }
    const errVar = catchMatch[1];
    const windowEnd = Math.min(lines.length, idx + 5);
    const bodyText = lines.slice(idx + 1, windowEnd).join("\n");
    const lowerBody = bodyText.toLowerCase();
    const hasOpaquePhrase = OPAQUE_ERROR_PHRASES.some((phrase) => lowerBody.includes(phrase));
    const hasErrVarReference = errVar !== undefined && new RegExp(`\\b${errVar}\\b`).test(bodyText);

    if (hasOpaquePhrase && !hasErrVarReference) {
      findings.push({
        ruleId: "trustworthy-ai-opaque-error-swallow",
        category: "code-smell",
        severity: "medium",
        filePath,
        lineNumber: idx + 1,
        codeSnippet: line.trim().slice(0, 140),
        message:
          "Catch block discards error context and emits an opaque generic error message, harming explainability.",
        hint: "Include structured error codes, failure location, and sanitized diagnostic context so decisions and failures remain explainable.",
      });
    }
  }
};

const analyzeFile = (
  filePath: string,
  content: string,
  isTestFile: boolean,
): readonly CodeScanFinding[] => {
  if (!CODE_FILE_PATTERN.test(filePath)) {
    return [];
  }

  const findings: CodeScanFinding[] = [];
  const lines = content.split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx += 1) {
    analyzeLineTrustRules(filePath, idx + 1, lines[idx] ?? "", isTestFile, findings);
  }
  if (!isTestFile) {
    analyzeOpaqueCatchBlocks(filePath, lines, findings);
  }
  return findings;
};

const computeTrustAssessment = (
  findings: readonly CodeScanFinding[],
): { readonly trustScore: number; readonly trustVerdict: TrustworthyAiVerdict } => {
  let totalPenalty = 0;
  let hasCritical = false;
  let hasHigh = false;

  for (const item of findings) {
    totalPenalty += TRUST_PENALTY_BY_SEVERITY[item.severity];
    if (item.severity === "critical") {
      hasCritical = true;
    } else if (item.severity === "high") {
      hasHigh = true;
    }
  }

  const trustScore = Math.max(0, 100 - totalPenalty);
  let trustVerdict: TrustworthyAiVerdict = "REVIEW_REQUIRED";
  if (hasCritical || trustScore < 65) {
    trustVerdict = "UNTRUSTED";
  } else if (!hasHigh && trustScore >= 90) {
    trustVerdict = "TRUSTED";
  }

  return { trustScore, trustVerdict };
};

class TrustworthyAiRuleService {
  public analyzeFile(
    filePath: string,
    content: string,
    isTestFile: boolean,
  ): readonly CodeScanFinding[] {
    return analyzeFile(filePath, content, isTestFile);
  }

  public computeTrustAssessment(findings: readonly CodeScanFinding[]): {
    readonly trustScore: number;
    readonly trustVerdict: TrustworthyAiVerdict;
  } {
    return computeTrustAssessment(findings);
  }
}

export const trustworthyAiRuleService = new TrustworthyAiRuleService();
