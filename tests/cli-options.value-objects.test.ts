import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ArchOptions } from "../src/cli/class/options/arch-options.js";
import { CommitOptions } from "../src/cli/class/options/commit-options.js";
import { ScaffoldOptions } from "../src/cli/class/options/scaffold-options.js";
import { CliArgScanner } from "../src/cli/class/cli-arg-scanner.js";

void describe("CLI Options classic TypeScript OOP classes and CliArgScanner", () => {
  void it("scans sequential tokens, required values, and integers via CliArgScanner", () => {
    const scanner = new CliArgScanner(["--port", "8080", "status"]);
    assert.equal(scanner.hasMore(), true);
    assert.equal(scanner.getCursor(), 0);
    assert.equal(scanner.nextToken(), "--port");
    assert.equal(scanner.readIntInRange("--port", 0, 65535), 8080);
    assert.equal(scanner.nextToken(), "status");
    assert.equal(scanner.hasMore(), false);
    assert.equal(scanner.getCursor(), 3);

    const parsedIntScanner = new CliArgScanner(["--port", "4567"]);
    parsedIntScanner.nextToken();
    assert.equal(parsedIntScanner.readParsedInteger("--port"), 4567);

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

  void it("supports both ArchOptions.fromArgs and direct OOP getX/setX methods with validation", () => {
    const defaults = ArchOptions.fromArgs([]);
    assert.equal(defaults.getMode(), "open");
    assert.equal(defaults.getPort(), undefined);
    assert.equal(defaults.getShouldOpenBrowser(), true);
    assert.equal(defaults.getShouldForceImport(), false);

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
    assert.equal(parsed.getMode(), "import");
    assert.equal(parsed.getCwd(), "/tmp/demo");
    assert.equal(parsed.getFilePath(), "docs/system.drawio");
    assert.equal(parsed.getPort(), 4567);
    assert.equal(parsed.getShouldOpenBrowser(), false);
    assert.equal(parsed.getShouldForceImport(), true);

    const manual = new ArchOptions();
    manual.setMode("show");
    manual.setPort(8080);
    manual.setShouldOpenBrowser(false);
    assert.equal(manual.getMode(), "show");
    assert.equal(manual.getPort(), 8080);
    assert.equal(manual.getShouldOpenBrowser(), false);

    assert.throws(() => manual.setPort(70000), /--port must be an integer between 0 and 65535\./);
    assert.throws(
      () => ArchOptions.fromArgs(["--port", "70000"]),
      /--port must be an integer between 0 and 65535\./,
    );
  });

  void it("supports CommitOptions.fromArgs and validates setters directly", () => {
    const parsed = CommitOptions.fromArgs([
      "--type",
      "refactor",
      "--scope",
      "cli",
      "-m",
      "adopt classic typescript oop",
      "--body",
      "use private fields and get-set methods",
      "--breaking",
      "--branch",
      "refactor/typescript-oop-cli-options",
      "--file",
      "src/cli/options/arch.options.ts",
    ]);
    assert.equal(parsed.getType(), "refactor");
    assert.equal(parsed.getScope(), "cli");
    assert.equal(parsed.getSubject(), "adopt classic typescript oop");
    assert.equal(parsed.getBody(), "use private fields and get-set methods");
    assert.equal(parsed.getIsBreaking(), true);
    assert.equal(parsed.getBranch(), "refactor/typescript-oop-cli-options");
    assert.deepEqual(parsed.getFiles(), ["src/cli/options/arch.options.ts"]);

    const manual = new CommitOptions();
    manual.setType("feat");
    manual.setSubject("add new option");
    assert.equal(manual.getType(), "feat");
    assert.equal(manual.getSubject(), "add new option");

    assert.throws(() => manual.setType("invalid"), /--type must be one of:/);
    assert.throws(() => CommitOptions.fromArgs(["-m"]), /-m requires a value\./);
  });

  void it("supports ScaffoldOptions.fromArgs and validates setters directly", () => {
    const parsed = ScaffoldOptions.fromArgs([
      "my-app",
      "react+nestjs",
      "--cwd",
      "/tmp/out",
      "--dry-run",
    ]);
    assert.equal(parsed.getProjectName(), "my-app");
    assert.equal(parsed.getFrontend(), "react");
    assert.equal(parsed.getBackend(), "nestjs");
    assert.equal(parsed.getParentDir(), "/tmp/out");
    assert.equal(parsed.getIsDryRun(), true);

    const manual = new ScaffoldOptions();
    manual.setProjectName("demo-app");
    manual.setPackageManager("pnpm");
    assert.equal(manual.getProjectName(), "demo-app");
    assert.equal(manual.getPackageManager(), "pnpm");

    assert.throws(() => manual.setPackageManager("pip"), /--pm must be one of:/);
    assert.throws(() => ScaffoldOptions.fromArgs(["--template"]), /--template requires a value\./);
  });
});
