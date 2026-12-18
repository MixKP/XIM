import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ArchOptions } from "../src/cli/options/arch.options.js";
import { CommitOptions } from "../src/cli/options/commit.options.js";
import { ScaffoldOptions } from "../src/cli/options/scaffold.options.js";
import { CliArgScanner } from "../src/cli/shared/cli-arg-scanner.js";

void describe("CLI Options immutable Value Objects and CliArgScanner", () => {
  void it("scans sequential tokens, required values, and bounded integers via CliArgScanner", () => {
    const scanner = new CliArgScanner(["--port", "8080", "status"]);
    assert.equal(scanner.hasMore, true);
    assert.equal(scanner.nextToken(), "--port");
    assert.equal(scanner.readIntInRange("--port", 0, 65535), 8080);
    assert.equal(scanner.nextToken(), "status");
    assert.equal(scanner.hasMore, false);

    const missingValueScanner = new CliArgScanner(["--file"]);
    missingValueScanner.nextToken();
    assert.throws(
      () => missingValueScanner.readRequiredValue("--file"),
      /--file requires a value\./,
    );

    const nextFlagScanner = new CliArgScanner(["--file", "--no-open"]);
    nextFlagScanner.nextToken();
    assert.throws(() => nextFlagScanner.readRequiredValue("--file"), /--file requires a value\./);

    const badIntScanner = new CliArgScanner(["--port", "99999"]);
    badIntScanner.nextToken();
    assert.throws(
      () => badIntScanner.readIntInRange("--port", 0, 65535),
      /--port must be an integer between 0 and 65535\./,
    );
  });

  void it("parses ArchOptions into an immutable Value Object and validates port range", () => {
    const defaults = ArchOptions.fromArgs([]);
    assert.equal(defaults.mode, "open");
    assert.equal(defaults.port, undefined);
    assert.equal(defaults.shouldOpenBrowser, true);
    assert.equal(defaults.shouldForceImport, false);

    const parsed = ArchOptions.fromArgs([
      "import",
      "--cwd",
      "/tmp/demo",
      "--file",
      "docs/system.drawio",
      "--port",
      "4567",
      "--no-open",
    ]);
    assert.equal(parsed.mode, "import");
    assert.equal(parsed.cwd, "/tmp/demo");
    assert.equal(parsed.filePath, "docs/system.drawio");
    assert.equal(parsed.port, 4567);
    assert.equal(parsed.shouldOpenBrowser, false);
    assert.equal(parsed.shouldForceImport, true);

    assert.throws(
      () => ArchOptions.fromArgs(["--port", "70000"]),
      /--port must be an integer between 0 and 65535\./,
    );
  });

  void it("parses CommitOptions and rejects missing required flag values", () => {
    const parsed = CommitOptions.fromArgs([
      "--type",
      "refactor",
      "--scope",
      "cli",
      "-m",
      "introduce value objects",
      "--body",
      "replace procedural parsers",
      "--breaking",
      "--branch",
      "refactor/cli-vo",
      "--file",
      "src/cli/options/arch.options.ts",
    ]);
    assert.equal(parsed.type, "refactor");
    assert.equal(parsed.scope, "cli");
    assert.equal(parsed.subject, "introduce value objects");
    assert.equal(parsed.body, "replace procedural parsers");
    assert.equal(parsed.isBreaking, true);
    assert.equal(parsed.branch, "refactor/cli-vo");
    assert.deepEqual(parsed.files, ["src/cli/options/arch.options.ts"]);

    assert.throws(() => CommitOptions.fromArgs(["-m"]), /-m requires a value\./);
  });

  void it("parses ScaffoldOptions including positional project name, stack shorthand, and flags", () => {
    const parsed = ScaffoldOptions.fromArgs([
      "my-app",
      "react+nestjs",
      "--cwd",
      "/tmp/out",
      "--dry-run",
    ]);
    assert.equal(parsed.projectName, "my-app");
    assert.equal(parsed.frontend, "react");
    assert.equal(parsed.backend, "nestjs");
    assert.equal(parsed.parentDir, "/tmp/out");
    assert.equal(parsed.isDryRun, true);

    assert.throws(() => ScaffoldOptions.fromArgs(["--template"]), /--template requires a value\./);
  });
});
