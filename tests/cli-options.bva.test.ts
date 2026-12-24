import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ArchOptions } from "../src/cli/class/options/arch-options.js";
import { CommitOptions } from "../src/cli/class/options/commit-options.js";
import { DoctorOptions } from "../src/cli/class/options/doctor-options.js";
import { GetOptions } from "../src/cli/class/options/get-options.js";
import { InitOptions } from "../src/cli/class/options/init-options.js";
import { ListOptions } from "../src/cli/class/options/list-options.js";
import { McpOptions } from "../src/cli/class/options/mcp-options.js";
import { MergeOptions } from "../src/cli/class/options/merge-options.js";
import { RecommendOptions } from "../src/cli/class/options/recommend-options.js";
import { ScaffoldOptions } from "../src/cli/class/options/scaffold-options.js";
import { VerifyOptions } from "../src/cli/class/options/verify-options.js";
import { WorktreeOptions } from "../src/cli/class/options/worktree-options.js";
import { CliArgScanner } from "../src/cli/class/cli-arg-scanner.js";
import { gitCommitService } from "../src/domain/class/git/git-commit-service.js";
import { KNOWLEDGE_CATEGORIES } from "../src/domain/model/knowledge.js";

void describe("Boundary Value Analysis (BVA: Normal 4n+1, Robust 6n+1, Worst-Case 5^n) across CLI Options & Domain", () => {
  void it("enforces Robust BVA (6n+1 + malformed) on ArchOptions port [0..65535]", () => {
    const validPortBoundaries = [0, 1, 8080, 65534, 65535] as const;
    for (const port of validPortBoundaries) {
      const fromCli = ArchOptions.fromArgs(["--port", String(port)]);
      assert.equal(fromCli.getPort(), port);

      const viaSetter = new ArchOptions();
      viaSetter.setPort(port);
      assert.equal(viaSetter.getPort(), port);
    }

    const invalidNumericPorts = [-1, 65536, 3.14, Number.NaN] as const;
    for (const invalidPort of invalidNumericPorts) {
      const viaSetter = new ArchOptions();
      assert.throws(
        () => viaSetter.setPort(invalidPort),
        /--port must be an integer between 0 and 65535\./,
      );
    }

    for (const invalidCliPort of ["-1", "65536", "3.14", "abc"]) {
      assert.throws(
        () => ArchOptions.fromArgs(["--port", invalidCliPort]),
        /--port must be an integer between 0 and 65535\./,
      );
    }
    assert.throws(() => ArchOptions.fromArgs(["--port", ""]), /--port requires a value\./);
  });

  void it("enforces Robust BVA (6n+1 + malformed) on RecommendOptions limit [1..8]", () => {
    const validLimitBoundaries = [1, 2, 4, 7, 8] as const;
    for (const limit of validLimitBoundaries) {
      const fromCli = RecommendOptions.fromArgs(["strategy", "--limit", String(limit)]);
      assert.equal(fromCli.getLimit(), limit);

      const viaSetter = new RecommendOptions();
      viaSetter.setLimit(limit);
      assert.equal(viaSetter.getLimit(), limit);
    }

    const invalidNumericLimits = [-1, 0, 9, 2.5, Number.NaN] as const;
    for (const invalidLimit of invalidNumericLimits) {
      const viaSetter = new RecommendOptions();
      assert.throws(
        () => viaSetter.setLimit(invalidLimit),
        /--limit must be an integer between 1 and 8\./,
      );
    }

    for (const invalidCliLimit of ["-1", "0", "9", "2.5", "eight"]) {
      assert.throws(
        () => RecommendOptions.fromArgs(["strategy", "--limit", invalidCliLimit]),
        /--limit must be an integer between 1 and 8\./,
      );
    }
  });

  void it("enforces Robust BVA (6n+1) and cursor edge cases on CliArgScanner", () => {
    const emptyScanner = new CliArgScanner([]);
    assert.equal(emptyScanner.hasMore(), false);
    assert.equal(emptyScanner.getCursor(), 0);
    assert.throws(() => emptyScanner.nextToken(), /Unexpected end of CLI arguments\./);

    const validRangeValues = [10, 11, 15, 19, 20] as const;
    for (const value of validRangeValues) {
      const scanner = new CliArgScanner(["--count", String(value)]);
      scanner.nextToken();
      assert.equal(scanner.readIntInRange("--count", 10, 20), value);
      assert.equal(scanner.hasMore(), false);
    }

    for (const outOfRange of ["9", "21", "15.5", "nan"]) {
      const scanner = new CliArgScanner(["--count", outOfRange]);
      scanner.nextToken();
      assert.throws(
        () => scanner.readIntInRange("--count", 10, 20),
        /--count must be an integer between 10 and 20\./,
      );
    }
  });

  void it("enforces Commit Header Length BVA (0, 1, 99, 100, 101 chars) on Conventional Commits", () => {
    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp/repo",
          type: "feat",
          subject: "",
        }),
      /Commit subject is required\./,
    );
    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp/repo",
          type: "feat",
          subject: "   ",
        }),
      /Commit subject is required\./,
    );

    const minFormatted = gitCommitService.formatConventionalCommit({
      repoPath: "/tmp/repo",
      type: "feat",
      subject: "a",
    });
    assert.equal(minFormatted.header, "feat: a");
    assert.equal(minFormatted.header.length, 7);

    const maxMinusOne = gitCommitService.formatConventionalCommit({
      repoPath: "/tmp/repo",
      type: "feat",
      subject: "a".repeat(93),
    });
    assert.equal(maxMinusOne.header.length, 99);

    const exactMax = gitCommitService.formatConventionalCommit({
      repoPath: "/tmp/repo",
      type: "feat",
      subject: "a".repeat(94),
    });
    assert.equal(exactMax.header.length, 100);

    assert.throws(
      () =>
        gitCommitService.formatConventionalCommit({
          repoPath: "/tmp/repo",
          type: "feat",
          subject: "a".repeat(95),
        }),
      /100/,
    );
    assert.throws(() => CommitOptions.fromArgs([]), /Commit message is required/i);
  });

  void it("enforces Worst-Case Multi-Variable BVA (5^2 = 25 combinations) on RecommendOptions", () => {
    const limitBoundaries = [1, 2, 4, 7, 8] as const;
    const wordCountBoundaries = [1, 2, 5, 19, 20] as const;
    let executedCombinations = 0;

    for (const limit of limitBoundaries) {
      for (const wordCount of wordCountBoundaries) {
        const words = Array.from({ length: wordCount }, (_, index) => `word${index + 1}`);
        const options = RecommendOptions.fromArgs([...words, "--limit", String(limit)]);
        assert.equal(options.getLimit(), limit);
        assert.equal(options.getTaskOrSmell(), words.join(" "));
        executedCombinations += 1;
      }
    }

    assert.equal(executedCombinations, 25);
  });

  void it("enforces boundary conditions across the remaining 9 CLI Options classes", () => {
    const emptyDoctor = DoctorOptions.fromArgs([]);
    assert.equal(emptyDoctor.getConfigPath(), undefined);
    assert.equal(emptyDoctor.getTargetCwd(), undefined);
    const fullDoctor = DoctorOptions.fromArgs(["--cwd", "/repo", "--config", "xim.json"]);
    assert.equal(fullDoctor.getTargetCwd(), "/repo");
    assert.equal(fullDoctor.getConfigPath(), "xim.json");
    assert.throws(() => DoctorOptions.fromArgs(["--cwd"]), /--cwd requires a value\./);
    assert.throws(
      () => DoctorOptions.fromArgs(["--config", "--cwd"]),
      /--config requires a value\./,
    );

    const emptyGet = GetOptions.fromArgs([]);
    assert.equal(emptyGet.getSlug(), undefined);
    assert.deepEqual(emptyGet.getSectionQueries(), []);
    const fullGet = GetOptions.fromArgs([
      "typescript",
      "-s",
      "Types",
      "--section",
      "Errors",
      "--raw",
    ]);
    assert.equal(fullGet.getSlug(), "typescript");
    assert.deepEqual(fullGet.getSectionQueries(), ["Types", "Errors"]);
    assert.equal(fullGet.getShouldIncludeRaw(), true);
    fullGet.setSectionQueries(["OnlyOne"]);
    assert.deepEqual(fullGet.getSectionQueries(), ["OnlyOne"]);
    assert.throws(() => GetOptions.fromArgs(["typescript", "-s"]), /-s requires a value\./);

    const initProject = InitOptions.fromArgs([
      "--scope",
      "project",
      "--mode",
      "npx",
      "--targets",
      "agy,claude,agy",
    ]);
    assert.equal(initProject.getScope(), "project");
    assert.equal(initProject.getMcpMode(), "npx");
    assert.deepEqual(initProject.getTargets(), ["antigravity", "claude-code"]);
    const initGlobal = InitOptions.fromArgs(["--scope", "global", "--mode", "global-bin"]);
    assert.equal(initGlobal.getScope(), "global");
    assert.equal(initGlobal.getMcpMode(), "global-bin");
    assert.throws(() => InitOptions.fromArgs(["--scope", "workspace"]), /--scope must be/);
    assert.throws(() => InitOptions.fromArgs(["--mode", "custom"]), /--mode must be/);
    assert.throws(
      () => InitOptions.fromArgs(["--targets", ","]),
      /--targets requires at least one target name\./,
    );
    assert.throws(() => InitOptions.fromArgs(["--bad"]), /Unknown option for 'xim setup'/);

    const emptyList = ListOptions.fromArgs([]);
    assert.equal(emptyList.getQuery(), undefined);
    emptyList.setQuery("   ");
    assert.equal(emptyList.getQuery(), undefined);
    const firstCategory = KNOWLEDGE_CATEGORIES[0];
    const lastCategory = KNOWLEDGE_CATEGORIES[KNOWLEDGE_CATEGORIES.length - 1];
    assert.ok(lastCategory !== undefined);
    assert.equal(ListOptions.fromArgs(["--category", firstCategory]).getCategory(), firstCategory);
    assert.equal(ListOptions.fromArgs(["--category", lastCategory]).getCategory(), lastCategory);
    assert.throws(() => ListOptions.fromArgs(["--category", "unknown-cat"]), /--category must be/);

    assert.equal(McpOptions.fromArgs([]).getConfigPath(), undefined);
    assert.equal(McpOptions.fromArgs(["--config", "xim.json"]).getConfigPath(), "xim.json");
    assert.throws(() => McpOptions.fromArgs(["--config"]), /--config requires a value\./);

    const emptyMerge = MergeOptions.fromArgs([]);
    assert.equal(emptyMerge.getBranch(), undefined);
    assert.equal(emptyMerge.getShouldDeleteBranch(), false);
    const fullMerge = MergeOptions.fromArgs(["feat/a", "-d"]);
    assert.equal(fullMerge.getBranch(), "feat/a");
    assert.equal(fullMerge.getShouldDeleteBranch(), true);
    assert.throws(
      () => MergeOptions.fromArgs(["feat/a", "feat/b"]),
      /Unknown option for 'xim merge'/,
    );
    assert.throws(() => MergeOptions.fromArgs(["--bad"]), /Unknown option for 'xim merge'/);

    const scaffoldTwoPartMember = ScaffoldOptions.fromArgs([
      "my-app",
      "--member",
      "apps/web:vite",
      "--member",
      "apps/api:hono:node",
    ]);
    assert.equal(scaffoldTwoPartMember.getMembers().length, 2);
    assert.throws(() => ScaffoldOptions.fromArgs(["my-app", "react+"]), /Invalid full-stack/);
    assert.throws(() => ScaffoldOptions.fromArgs(["my-app", "+nestjs"]), /Invalid full-stack/);
    assert.throws(
      () => ScaffoldOptions.fromArgs(["my-app", "react+nestjs+go"]),
      /Invalid full-stack/,
    );
    assert.throws(
      () => ScaffoldOptions.fromArgs(["my-app", "--member", "apps/web"]),
      /Invalid --member/,
    );
    assert.throws(
      () => ScaffoldOptions.fromArgs(["my-app", "--member", ":vite"]),
      /Invalid --member/,
    );
    assert.throws(() => ScaffoldOptions.fromArgs(["--topology", "bad"]), /--topology must be/);
    assert.throws(() => ScaffoldOptions.fromArgs(["--preset", "bad"]), /--preset must be/);

    const emptyVerify = VerifyOptions.fromArgs([]);
    assert.equal(emptyVerify.getShouldCheckStagedOnly(), false);
    assert.equal(emptyVerify.getTargetCwd(), undefined);
    const fullVerify = VerifyOptions.fromArgs(["--staged", "--cwd", "/repo"]);
    assert.equal(fullVerify.getShouldCheckStagedOnly(), true);
    assert.equal(fullVerify.getTargetCwd(), "/repo");
    assert.throws(() => VerifyOptions.fromArgs(["--all"]), /Unknown option for 'xim verify'/);

    assert.throws(() => WorktreeOptions.fromArgs([]), /Branch name is required/);
    assert.equal(WorktreeOptions.fromArgs(["feat/a"]).getBranch(), "feat/a");
    const twoArgWorktree = WorktreeOptions.fromArgs(["feat/a", "../wt"]);
    assert.equal(twoArgWorktree.getBranch(), "feat/a");
    assert.equal(twoArgWorktree.getWorktreePath(), "../wt");
    assert.throws(
      () => WorktreeOptions.fromArgs(["feat/a", "../wt", "extra"]),
      /Unexpected argument for 'xim worktree'/,
    );
    assert.throws(() => twoArgWorktree.setBranch("   "), /Branch name is required/);
    assert.throws(() => WorktreeOptions.fromArgs(["--bad"]), /Unknown option for 'xim worktree'/);
  });
});
