import type { DiagnosticFailure, DiagnosticFailureCode } from "../../model/diagnostic-failure.js";

interface DiagnosticRule {
  readonly code: DiagnosticFailureCode;
  readonly errnoCodes?: readonly string[];
  readonly messagePattern: RegExp;
  readonly hint: string;
}

const DIAGNOSTIC_RULES: readonly DiagnosticRule[] = [
  {
    code: "invalid-option",
    messagePattern: /\bUnknown option\b|\brequires a value\b|\bInvalid --/i,
    hint: "Run 'xim help <command>' to inspect supported options and usage examples.",
  },
  {
    code: "path-traversal-blocked",
    messagePattern: /within workspace root|escapes workspace/i,
    hint: "Pass a relative path inside the workspace root without '..' traversal segments.",
  },
  {
    code: "protected-branch-or-commit",
    messagePattern:
      /Direct commits to|protected branch|branch name|Conventional Commit|Commit subject|Blocked secret/i,
    hint: "Branch '<prefix>/<kebab-name>' off 'dev', keep secrets out of Git, and provide a valid Conventional Commit subject.",
  },
  {
    code: "invalid-diagram-xml",
    messagePattern: /<mxfile|<mxGraphModel|Architecture diagram|node id|Edge (?:source|target)/i,
    hint: "Ensure the '.drawio' file contains valid '<mxfile>' / '<mxGraphModel>' XML or regenerate via 'xim arch import'.",
  },
  {
    code: "scaffold-validation-error",
    messagePattern:
      /\bpreset\b|\bframework\b|\bscaffold\b|\bprojectName\b|\bparentDir\b|Unsupported Vite|package manager/i,
    hint: "Check supported presets (vite, nextjs, angular, nestjs, hono, ts-clean, spring-boot, python-uv, go-mod, rust-cargo) via 'xim help create'.",
  },
  {
    code: "invalid-configuration",
    messagePattern: /Invalid config|xim\.config\.json|JSON/i,
    hint: "Validate 'xim.config.json' against 'xim.config.schema.json' or run 'xim doctor'.",
  },
  {
    code: "address-in-use",
    errnoCodes: ["EADDRINUSE"],
    messagePattern: /\bEADDRINUSE\b|address already in use/i,
    hint: "Pass '--port <free-port>' or omit '--port' to let xim bind an automatic free port.",
  },
  {
    code: "permission-denied",
    errnoCodes: ["EACCES", "EPERM"],
    messagePattern: /\b(?:EACCES|EPERM)\b|permission denied/i,
    hint: "Check read/write permissions on the target path or choose an accessible workspace directory.",
  },
  {
    code: "path-not-found",
    errnoCodes: ["ENOENT", "ENOTDIR"],
    messagePattern: /\bENOENT\b|does not exist|not found/i,
    hint: "Verify the target path or '--cwd <dir>' exists and is spelled correctly.",
  },
  {
    code: "git-repository-error",
    messagePattern: /not a git repository|\bgit\b/i,
    hint: "Ensure '--cwd' points to an initialized Git repository with a clean working tree and 'dev' branch.",
  },
];

const readStringField = (error: unknown, fieldName: string): string | undefined => {
  if (typeof error !== "object" || error === null || !(fieldName in error)) {
    return undefined;
  }
  const value: unknown = Reflect.get(error, fieldName);
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
};

const classifyFailure = (operationLocation: string, error: unknown): DiagnosticFailure => {
  const reason = error instanceof Error ? error.message : String(error);
  const errnoCode = readStringField(error, "code");
  const errorPath = readStringField(error, "path");
  const location =
    errorPath !== undefined ? `${operationLocation} (${errorPath})` : operationLocation;

  for (const rule of DIAGNOSTIC_RULES) {
    const isErrnoMatch = errnoCode !== undefined && rule.errnoCodes?.includes(errnoCode) === true;
    if (isErrnoMatch || rule.messagePattern.test(reason)) {
      return {
        code: rule.code,
        location,
        reason,
        hint: rule.hint,
      };
    }
  }

  return {
    code: "operation-failed",
    location,
    reason,
    hint: `Verify the inputs for '${operationLocation}' and run 'xim doctor' to inspect workspace health.`,
  };
};

const formatFailure = (failure: DiagnosticFailure): string => {
  return [
    `Error [${failure.code}]: ${failure.reason}`,
    `  Location: ${failure.location}`,
    `  Hint: ${failure.hint}`,
  ].join("\n");
};

class DiagnosticErrorService {
  public classifyFailure(operationLocation: string, error: unknown): DiagnosticFailure {
    return classifyFailure(operationLocation, error);
  }

  public formatFailure(failure: DiagnosticFailure): string {
    return formatFailure(failure);
  }

  public formatCaughtError(operationLocation: string, error: unknown): string {
    return formatFailure(classifyFailure(operationLocation, error));
  }
}

export const diagnosticErrorService = new DiagnosticErrorService();
