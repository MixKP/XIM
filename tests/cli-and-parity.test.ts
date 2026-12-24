import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { promisify } from "node:util";
import { GitDiffVerifier } from "../src/adapters/class/git/git-diff-verifier.js";
import { ManifestProjectStackDetector } from "../src/adapters/class/knowledge/manifest-project-stack-detector.js";
import { MarkdownKnowledgeRepository } from "../src/adapters/repository/markdown-knowledge-repository.js";
import { JsonConfigLoader } from "../src/adapters/repository/json-config-loader.js";
import { CliRouter } from "../src/cli/class/cli-router.js";
import { DoctorCommand } from "../src/cli/class/commands/doctor-command.js";
import { GetCommand } from "../src/cli/class/commands/get-command.js";
import { ListCommand } from "../src/cli/class/commands/list-command.js";
import { RecommendCommand } from "../src/cli/class/commands/recommend-command.js";
import { VerifyCommand } from "../src/cli/class/commands/verify-command.js";
import type { XimConfig } from "../src/domain/model/setup-config.js";
import { DoctorTool } from "../src/mcp/class/tools/doctor-tool.js";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");
const execFileAsync = promisify(execFile);

void describe("CLI and MCP parity (DoctorTool, RecommendCommand, VerifyCommand, GetCommand)", () => {
  void it("runs xim_doctor over MCP reporting playbooks, zero health issues, and detected stack", async () => {
    const configLoader = new JsonConfigLoader(PACKAGE_ROOT);
    const stackDetector = new ManifestProjectStackDetector();
    const createRepo = (config: XimConfig): MarkdownKnowledgeRepository =>
      new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);

    const doctorTool = new DoctorTool(configLoader, createRepo, stackDetector);
    const response = await doctorTool.execute({ cwd: PACKAGE_ROOT });
    const text = response.content[0]?.text ?? "";

    assert.equal(response.isError, undefined);
    assert.match(text, /Playbooks: 85 loaded/);
    assert.match(text, /Health audit: OK \(0 issues\)/);
    assert.match(text, /languages=\[typescript-best-practices\]/);
  });

  void it("dispatches recommend, verify, doctor, list, and get --section through CliRouter", async () => {
    const tempRepo = await mkdtemp(path.join(os.tmpdir(), "xim-cli-parity-"));
    try {
      await execFileAsync("git", ["init", "-b", "main"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.name", "Xim Test"], { cwd: tempRepo });
      await execFileAsync("git", ["config", "user.email", "xim@example.com"], { cwd: tempRepo });
      await writeFile(path.join(tempRepo, "app.ts"), "export const ready = true;\n", "utf8");
      await execFileAsync("git", ["add", "-A"], { cwd: tempRepo });
      await execFileAsync("git", ["commit", "-m", "chore: init"], { cwd: tempRepo });

      const configLoader = new JsonConfigLoader(PACKAGE_ROOT);
      const stackDetector = new ManifestProjectStackDetector();
      const verifier = new GitDiffVerifier();
      const createRepo = (config: XimConfig): MarkdownKnowledgeRepository =>
        new MarkdownKnowledgeRepository(config.knowledgeDirs, config.antiSlop.corePlaybooks);

      const router = new CliRouter([
        new RecommendCommand(configLoader, createRepo, stackDetector),
        new VerifyCommand(verifier),
        new DoctorCommand(configLoader, createRepo, stackDetector),
        new ListCommand(configLoader, createRepo),
        new GetCommand(configLoader, createRepo),
      ]);

      assert.equal(await router.dispatch(["recommend", "strategy", "installers", "--excerpts"]), 0);
      assert.equal(await router.dispatch(["verify", "--cwd", tempRepo]), 0);
      assert.equal(await router.dispatch(["doctor", "--cwd", PACKAGE_ROOT]), 0);
      assert.equal(await router.dispatch(["list", "--core"]), 0);
      assert.equal(
        await router.dispatch([
          "get",
          "typescript-best-practices",
          "--section",
          "Discriminated Unions",
        ]),
        0,
      );
      assert.equal(
        await router.dispatch(["get", "sdlc", "--section", "Non-Functional Requirements"]),
        0,
      );
      assert.equal(await router.dispatch(["get", "owasp"]), 0);
      assert.equal(await router.dispatch(["get", "top10"]), 0);
      assert.equal(await router.dispatch(["get", "owasp-2025"]), 0);
      assert.equal(await router.dispatch(["get", "owasp-2021"]), 0);
      assert.equal(await router.dispatch(["get", "owasp", "--section", "Supply Chain"]), 0);
      assert.equal(await router.dispatch(["get", "owasp-03-2025"]), 0);
      assert.equal(await router.dispatch(["get", "a10:2025"]), 0);
      assert.equal(await router.dispatch(["get", "a06:2021"]), 0);
      assert.equal(await router.dispatch(["get", "a10:2021", "--section", "Attack Scenarios"]), 0);
      assert.equal(await router.dispatch(["get", "ui-design"]), 0);
      assert.equal(await router.dispatch(["get", "figma"]), 0);
      assert.equal(await router.dispatch(["get", "hig"]), 0);
      assert.equal(await router.dispatch(["get", "apple-hig", "--section", "User Agency"]), 0);
      assert.equal(await router.dispatch(["get", "ux"]), 0);
      assert.equal(await router.dispatch(["get", "nielsen", "--section", "Nielsen"]), 0);
      assert.equal(await router.dispatch(["get", "heart", "--section", "HEART"]), 0);
      assert.equal(await router.dispatch(["get", "ui-ux"]), 0);
      assert.equal(await router.dispatch(["get", "ui-ux", "--section", "Doherty"]), 0);
      assert.equal(await router.dispatch(["get", "ui-ux", "--section", "User Agency"]), 0);
      assert.equal(await router.dispatch(["get", "mvc"]), 0);
      assert.equal(await router.dispatch(["get", "mvp", "--section", "Passive View"]), 0);
      assert.equal(await router.dispatch(["get", "mvvm", "--section", "MVVM"]), 0);
      assert.equal(await router.dispatch(["get", "mvt", "--section", "MVT"]), 0);
      assert.equal(
        await router.dispatch([
          "get",
          "action-domain-responder",
          "--section",
          "Action-Domain-Responder",
        ]),
        0,
      );
      assert.equal(await router.dispatch(["get", "microkernel", "--section", "Microkernel"]), 0);
      assert.equal(await router.dispatch(["get", "ddd", "--section", "Bounded Context"]), 0);
      assert.equal(
        await router.dispatch(["get", "outbox", "--section", "Transactional Outbox"]),
        0,
      );
      assert.equal(await router.dispatch(["get", "c4", "--section", "C4"]), 0);
      assert.equal(
        await router.dispatch(["get", "fitness-functions", "--section", "Fitness Functions"]),
        0,
      );
      assert.equal(await router.dispatch(["get", "arch-guild"]), 0);
      assert.equal(await router.dispatch(["get", "arch-guild", "--section", "Saga"]), 0);
      assert.equal(await router.dispatch(["get", "arch-guild", "--section", "Team Topologies"]), 0);
      assert.equal(await router.dispatch(["get", "devsecops"]), 0);
      assert.equal(await router.dispatch(["get", "wstg"]), 0);
      assert.equal(await router.dispatch(["get", "owasp-wstg"]), 0);
      assert.equal(
        await router.dispatch(["get", "web-security-testing", "--section", "WSTG-CLNT"]),
        0,
      );
      assert.equal(await router.dispatch(["get", "cheatsheet"]), 0);
      assert.equal(await router.dispatch(["get", "oauth2"]), 0);
      assert.equal(await router.dispatch(["get", "csp"]), 0);
      assert.equal(await router.dispatch(["get", "prompt-injection", "--section", "AI Agent"]), 0);
      assert.equal(await router.dispatch(["get", "asvs"]), 0);
      assert.equal(await router.dispatch(["get", "owasp-asvs"]), 0);
      assert.equal(await router.dispatch(["get", "asvs-5", "--section", "V17"]), 0);
      assert.equal(await router.dispatch(["get", "webrtc", "--section", "WebRTC"]), 0);
      assert.equal(await router.dispatch(["get", "isc2"]), 0);
      assert.equal(await router.dispatch(["get", "bcp", "--section", "BIA"]), 0);
      assert.equal(await router.dispatch(["get", "pdpa"]), 0);
      assert.equal(await router.dispatch(["get", "ncsa", "--section", "CII"]), 0);
    } finally {
      await rm(tempRepo, { recursive: true, force: true });
    }
  });
});
