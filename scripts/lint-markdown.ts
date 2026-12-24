import { markdownLintService } from "../src/adapters/class/knowledge/markdown-lint-service.js";

const runMarkdownLintCli = async (argv: readonly string[]): Promise<void> => {
  const shouldFix = argv.includes("--fix");
  const targetFiles = argv.filter((arg) => arg !== "--fix");
  const violations = await markdownLintService.lintWorkspaceFiles(
    process.cwd(),
    targetFiles,
    shouldFix,
  );

  if (violations.length === 0) {
    return;
  }

  for (const violation of violations) {
    process.stderr.write(
      `${violation.filePath}:${violation.lineNumber ?? 1} [${violation.severity}] ${violation.detail}\n`,
    );
  }
  process.exitCode = 1;
};

await runMarkdownLintCli(process.argv.slice(2));
